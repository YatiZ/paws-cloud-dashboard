begin;

-- Keep the Data API closed to browser roles, including older clients with a session.
drop policy if exists catalog_admin_read on public.products;
drop policy if exists catalog_admin_insert on public.products;
drop policy if exists catalog_admin_update on public.products;
drop policy if exists catalog_admin_read on public.categories;
drop policy if exists catalog_admin_insert on public.categories;
drop policy if exists catalog_admin_update on public.categories;
drop policy if exists catalog_admin_read on public.inventory_movements;

revoke all on public.products, public.categories, public.inventory_movements,
  public.inventory_balances, public.inventory_stock, public.inventory_summary
  from public, anon, authenticated, service_role;

-- Table-level REVOKE does not remove existing column-level grants.
revoke insert (name, sku, category_id, brand, description, image_url, unit, cost_price, selling_price, minimum_stock, is_active),
  update (name, sku, category_id, brand, description, image_url, unit, cost_price, selling_price, minimum_stock, is_active)
  on public.products from authenticated;
revoke insert (name), update (name, is_active) on public.categories from authenticated;

-- The Supabase secret key uses service_role. Permit catalog writes and ledger reads,
-- with ledger writes restricted to the transactional function.
grant select on public.products, public.categories, public.inventory_movements,
  public.inventory_balances, public.inventory_stock, public.inventory_summary to service_role;
grant insert (name, sku, category_id, brand, description, image_url, unit, cost_price, selling_price, minimum_stock, is_active),
  update (name, sku, category_id, brand, description, image_url, unit, cost_price, selling_price, minimum_stock, is_active)
  on public.products to service_role;
grant insert (name), update (name, is_active) on public.categories to service_role;

create or replace function public.record_inventory_movement(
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
    and p_allow_negative is true;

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
  to service_role;

drop function if exists public.is_catalog_admin();

commit;
