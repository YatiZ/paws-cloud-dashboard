-- Applied to the hosted project as grant_server_read_for_orders_and_items.
grant select (id, order_number, order_date, status, discount, total_amount, payment_status, payment_method)
  on public.orders to service_role;
grant select (id, order_id, product_name, quantity, unit_price, subtotal)
  on public.order_items to service_role;
