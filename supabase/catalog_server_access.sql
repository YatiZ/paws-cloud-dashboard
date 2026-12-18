-- Applied to the hosted Paws Cloud project as enable_server_catalog_on_existing_schema.
-- This change uses the existing catalog tables and stock function.
grant select on public.categories, public.products, public.inventory_movements to service_role;
grant insert (name), update (name, is_active) on public.categories to service_role;
grant insert (name, sku, category_id, brand, description, image_url, unit, cost_price, selling_price, minimum_stock),
      update (name, sku, category_id, brand, description, image_url, unit, cost_price, selling_price, minimum_stock, is_active, current_stock, updated_at)
  on public.products to service_role;
grant insert (product_id, movement_type, quantity, previous_stock, new_stock, reason, notes)
  on public.inventory_movements to service_role;

create or replace function public.record_stock_movement(
  p_product_id uuid,
  p_movement_type text,
  p_quantity numeric,
  p_reason text default null,
  p_notes text default null
) returns public.inventory_movements
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_product public.products%rowtype;
  v_new_stock numeric(15,2);
  v_movement public.inventory_movements%rowtype;
begin
  if current_user <> 'service_role' and auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Quantity must be greater than zero';
  end if;

  if p_movement_type not in ('IN', 'OUT', 'ADJUSTMENT') then
    raise exception 'Invalid movement type';
  end if;

  select * into v_product from public.products where id = p_product_id for update;

  if not found then
    raise exception 'Product not found';
  end if;

  if p_movement_type = 'IN' then
    v_new_stock := v_product.current_stock + p_quantity;
  elsif p_movement_type = 'OUT' then
    v_new_stock := v_product.current_stock - p_quantity;
  else
    v_new_stock := p_quantity;
  end if;

  if v_new_stock < 0 then
    raise exception 'Insufficient stock';
  end if;

  update public.products set current_stock = v_new_stock, updated_at = now() where id = p_product_id;

  insert into public.inventory_movements (
    product_id, movement_type, quantity, previous_stock, new_stock, reason, notes
  ) values (
    p_product_id, p_movement_type, p_quantity, v_product.current_stock, v_new_stock, p_reason, p_notes
  ) returning * into v_movement;

  return v_movement;
end;
$function$;

revoke execute on function public.record_stock_movement(uuid,text,numeric,text,text) from public, anon;
grant execute on function public.record_stock_movement(uuid,text,numeric,text,text) to authenticated, service_role;
