begin;

-- Keep existing product IDs and foreign keys intact.
alter table public.categories add column is_active boolean not null default true;

alter table public.products rename column reorder_level to minimum_stock;

alter table public.products
  add column cost_price numeric(14,2) not null default 0
    check (cost_price >= 0 and cost_price <> 'NaN'::numeric),
  add column is_active boolean not null default true;

update public.products set is_active = (status = 'active');
alter table public.products drop column status;

-- Reserve existing normalized SKUs before assigning identifiers to legacy rows.
-- Resolve collisions explicitly so an existing business SKU is never silently rewritten.
do $$
declare
  product record;
  candidate text;
begin
  if exists (
    select 1 from public.products where btrim(sku) <> ''
    group by upper(btrim(sku)) having count(*) > 1
  ) then
    raise exception 'Resolve case-insensitive duplicate product SKUs before migrating';
  end if;

  for product in select id from public.products where sku is null or btrim(sku) = '' loop
    candidate := 'LEGACY-' || product.id;
    while exists (select 1 from public.products where upper(btrim(sku)) = upper(candidate)) loop
      candidate := candidate || '-X';
    end loop;
    update public.products set sku = candidate where id = product.id;
  end loop;
end;
$$;

alter table public.products
  alter column sku set not null,
  add constraint products_sku_nonblank check (btrim(sku) <> ''),
  add constraint products_finite_amounts check (
    selling_price <> 'NaN'::numeric and minimum_stock <> 'NaN'::numeric
  ),
  drop constraint products_category_id_fkey,
  add constraint products_category_id_fkey foreign key (category_id)
    references public.categories(id) on delete restrict;

create unique index products_sku_normalized_key on public.products (upper(btrim(sku)));
create index products_name_id_idx on public.products (name, id);

insert into public.categories (name)
select seed.name from (values
  ('Cat Food'), ('Dog Food'), ('Cat Treats'), ('Dog Treats'), ('Cat Litter'),
  ('Toys'), ('Accessories'), ('Grooming & Hygiene'), ('Clothing'), ('Other')
) as seed(name)
where not exists (
  select 1 from public.categories c where lower(btrim(c.name)) = lower(seed.name)
);

create function public.set_product_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create trigger products_set_updated_at before update on public.products
for each row execute function public.set_product_updated_at();

-- Existing assignments stay valid when a category is archived.
create function public.check_product_category() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.category_id is not distinct from old.category_id then return new; end if;
  end if;
  if new.category_id is not null then
    perform 1 from public.categories where id = new.category_id and is_active for share;
    if not found then
      raise exception 'Choose an active category' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger products_check_category before insert or update of category_id on public.products
for each row execute function public.check_product_category();

-- Preserve original movement classifications and cost snapshots.
create type public.inventory_movement_type as enum ('IN', 'OUT', 'ADJUSTMENT');
alter table public.inventory_movements rename column movement_type to legacy_movement_type;
alter table public.inventory_movements
  alter column legacy_movement_type drop not null,
  add column movement_type public.inventory_movement_type,
  add column quantity numeric generated always as (abs(quantity_delta)) stored,
  add column previous_stock numeric,
  add column new_stock numeric,
  add column notes text,
  add column negative_authorized boolean not null default false;

with history as (
  select id, sum(quantity_delta) over (
    partition by product_id order by created_at, id rows unbounded preceding
  ) as balance from public.inventory_movements
)
update public.inventory_movements as m set
  movement_type = case
    when m.legacy_movement_type in ('adjustment_in', 'adjustment_out') then 'ADJUSTMENT'
    when m.quantity_delta > 0 then 'IN'
    else 'OUT'
  end::public.inventory_movement_type,
  previous_stock = history.balance - m.quantity_delta,
  new_stock = history.balance
from history where m.id = history.id;

alter table public.inventory_movements
  alter column movement_type set not null,
  alter column previous_stock set not null,
  alter column new_stock set not null,
  add constraint inventory_movement_stock_consistent check (
    new_stock = previous_stock + quantity_delta and quantity_delta <> 'NaN'::numeric
    and (movement_type <> 'IN' or quantity_delta > 0)
    and (movement_type <> 'OUT' or quantity_delta < 0)
    and (legacy_movement_type is not null or new_stock >= 0
      or (movement_type = 'ADJUSTMENT' and negative_authorized))
  );

create index inventory_movements_created_id_idx on public.inventory_movements (created_at desc, id desc);
create index inventory_movements_reference_idx on public.inventory_movements (reference_type, reference_id)
  where reference_id is not null;

alter view public.inventory_balances set (security_invoker = true);

create view public.inventory_stock with (security_invoker = true) as
select p.id as product_id, p.name, p.sku, p.category_id, c.name as category_name,
  p.is_active, p.minimum_stock, p.cost_price, b.current_stock,
  b.current_stock * p.cost_price as stock_value,
  case when b.current_stock <= 0 then 'Out of Stock'
    when b.current_stock <= p.minimum_stock then 'Low Stock'
    else 'In Stock'
  end as stock_status
from public.products p
join public.inventory_balances b on b.product_id = p.id
left join public.categories c on c.id = p.category_id;

-- Include archived products that still carry stock in units and valuation.
-- Replenishment alerts count active products only.
create view public.inventory_summary with (security_invoker = true) as
select count(*) as total_products,
  coalesce(sum(current_stock), 0) as total_stock_units,
  count(*) filter (where is_active and stock_status = 'Low Stock') as low_stock_products,
  count(*) filter (where is_active and stock_status = 'Out of Stock') as out_of_stock_products,
  coalesce(sum(stock_value), 0) as inventory_value
from public.inventory_stock;

create function public.is_catalog_admin() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'app_role' = 'admin', false);
$$;

revoke all on function public.is_catalog_admin() from public, anon;
grant execute on function public.is_catalog_admin() to authenticated;

-- Keep the starter's other business tables private until their modules define policies.
alter table public.suppliers enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.import_batches enable row level security;
alter table public.import_expenses enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_payments enable row level security;
alter table public.packaging_materials enable row level security;
alter table public.order_packaging enable row level security;
alter table public.expenses enable row level security;
alter table public.shareholders enable row level security;
alter table public.contributions enable row level security;
alter table public.business_settings enable row level security;

alter table public.products enable row level security;
alter table public.categories enable row level security;
alter table public.inventory_movements enable row level security;

create policy catalog_admin_read on public.products for select to authenticated using ((select public.is_catalog_admin()));
create policy catalog_admin_insert on public.products for insert to authenticated with check ((select public.is_catalog_admin()));
create policy catalog_admin_update on public.products for update to authenticated using ((select public.is_catalog_admin())) with check ((select public.is_catalog_admin()));
create policy catalog_admin_read on public.categories for select to authenticated using ((select public.is_catalog_admin()));
create policy catalog_admin_insert on public.categories for insert to authenticated with check ((select public.is_catalog_admin()));
create policy catalog_admin_update on public.categories for update to authenticated using ((select public.is_catalog_admin())) with check ((select public.is_catalog_admin()));
create policy catalog_admin_read on public.inventory_movements for select to authenticated using ((select public.is_catalog_admin()));

revoke all on public.products, public.categories, public.inventory_movements,
  public.inventory_balances, public.inventory_stock, public.inventory_summary from public, anon, authenticated;
grant select on public.products, public.categories, public.inventory_movements,
  public.inventory_balances, public.inventory_stock, public.inventory_summary to authenticated;
grant insert (name, sku, category_id, brand, description, image_url, unit, cost_price, selling_price, minimum_stock, is_active),
  update (name, sku, category_id, brand, description, image_url, unit, cost_price, selling_price, minimum_stock, is_active)
  on public.products to authenticated;
grant insert (name), update (name, is_active) on public.categories to authenticated;

create function public.record_inventory_movement(
  p_id uuid,
  p_product_id uuid,
  p_movement_type public.inventory_movement_type,
  p_amount numeric,
  p_reason text,
  p_notes text default null,
  p_reference_type text default 'manual',
  p_reference_id uuid default null,
  p_allow_negative boolean default false
) returns public.inventory_movements
language plpgsql security definer set search_path = '' as $$
declare
  movement public.inventory_movements%rowtype;
  previous_balance numeric;
  next_balance numeric;
  delta numeric;
  product_active boolean;
  last_movement_at timestamptz;
  can_go_negative boolean;
begin
  if not public.is_catalog_admin() then
    raise exception 'Catalog administrator access required' using errcode = '42501';
  end if;
  if p_id is null or p_product_id is null or p_movement_type is null
    or p_amount is null or not (abs(p_amount) <= 99999999999.999)
    or p_amount <> trunc(p_amount, 3)
    or (p_movement_type <> 'ADJUSTMENT' and p_amount <= 0)
    or p_reason is null or length(btrim(p_reason)) not between 1 and 300
    or length(p_notes) > 2000
    or p_reference_type is null or length(btrim(p_reference_type)) not between 1 and 50
  then
    raise exception 'Invalid movement details or quantity' using errcode = '23514';
  end if;

  -- Serialize changes for this product, including archival and concurrent adjustments.
  select is_active into product_active from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product was not found' using errcode = 'P0002';
  end if;

  select * into movement from public.inventory_movements where id = p_id;
  if found then
    if movement.legacy_movement_type is null and movement.product_id = p_product_id
      and movement.movement_type = p_movement_type
      and (case when p_movement_type = 'ADJUSTMENT' then movement.new_stock else movement.quantity end) = p_amount
      and movement.reason = btrim(p_reason)
      and movement.notes is not distinct from nullif(btrim(p_notes), '')
      and movement.reference_type = btrim(p_reference_type)
      and movement.reference_id is not distinct from p_reference_id
    then
      return movement;
    end if;
    raise exception 'This movement ID was already used for a different entry' using errcode = '23505';
  end if;

  if not product_active then
    raise exception 'Restore the archived product before recording a movement' using errcode = '23514';
  end if;

  select coalesce(sum(quantity_delta), 0), max(created_at)
    into previous_balance, last_movement_at
    from public.inventory_movements where product_id = p_product_id;

  delta := case p_movement_type
    when 'IN' then p_amount when 'OUT' then -p_amount else p_amount - previous_balance
  end;
  next_balance := previous_balance + delta;
  can_go_negative := p_movement_type = 'ADJUSTMENT'
    and p_allow_negative is true
    and coalesce(auth.jwt() -> 'app_metadata' -> 'allow_negative_stock' = 'true'::jsonb, false);

  if delta = 0 then
    raise exception 'The adjustment must change current stock' using errcode = '23514';
  end if;
  if abs(delta) > 99999999999.999 or abs(next_balance) > 99999999999.999 then
    raise exception 'The movement exceeds the supported stock range' using errcode = '23514';
  end if;
  if next_balance < 0 and not can_go_negative then
    raise exception 'This movement would make stock negative. A negative adjustment requires explicit authorization.'
      using errcode = '23514';
  end if;

  -- The insert is the stock change. There is no separately editable balance.
  insert into public.inventory_movements (
    id, product_id, movement_type, quantity_delta, previous_stock, new_stock,
    reference_type, reference_id, reason, notes, negative_authorized, created_at
  ) values (
    p_id, p_product_id, p_movement_type, delta, previous_balance, next_balance,
    btrim(p_reference_type), p_reference_id, btrim(p_reason), nullif(btrim(p_notes), ''),
    next_balance < 0 and can_go_negative,
    greatest(clock_timestamp(), last_movement_at + interval '1 microsecond')
  ) returning * into movement;
  return movement;
end;
$$;

revoke all on function public.record_inventory_movement(uuid, uuid, public.inventory_movement_type, numeric, text, text, text, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.record_inventory_movement(uuid, uuid, public.inventory_movement_type, numeric, text, text, text, uuid, boolean)
  to authenticated;

commit;
