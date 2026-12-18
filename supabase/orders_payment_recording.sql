-- Applied to the hosted project as enable_server_order_payment_recording.
grant select (customer_id, delivery_address) on public.orders to service_role;
grant select (id, name, phone, address) on public.customers to service_role;
grant update (payment_method, payment_status) on public.orders to service_role;
grant select (order_id, amount), insert (order_id, amount, payment_method)
  on public.order_payments to service_role;

create or replace function public.save_order_payment(
  p_order_id uuid,
  p_method text,
  p_received boolean
) returns void
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  order_status text;
  saved_status text;
  order_total numeric;
  recorded_amount numeric;
  balance numeric;
begin
  if current_user <> 'service_role' then
    raise exception 'Server access required.' using errcode = '42501';
  end if;
  if p_method is null or p_method not in ('KPAY', 'AYA_PAY', 'COD') or p_received is null then
    raise exception 'Choose a supported payment method.';
  end if;

  select status, payment_status, total_amount into order_status, saved_status, order_total
  from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;
  if order_status in ('CANCELLED', 'RETURNED') then
    raise exception 'Payment cannot be changed for a cancelled or returned order.';
  end if;
  if saved_status = 'PAID' then
    raise exception 'This order is already marked paid.';
  end if;

  if p_received then
    select coalesce(sum(amount), 0) into recorded_amount
    from public.order_payments where order_id = p_order_id;
    if saved_status = 'PARTIAL' and recorded_amount <= 0 then
      raise exception 'Check the previous payment before recording the balance.';
    end if;
    balance := order_total - recorded_amount;
    if balance <= 0 then
      raise exception 'This order has no outstanding balance.';
    end if;
    insert into public.order_payments (order_id, amount, payment_method)
    values (p_order_id, balance, p_method);
    update public.orders set payment_method = p_method, payment_status = 'PAID'
    where id = p_order_id;
  else
    update public.orders set payment_method = p_method where id = p_order_id;
  end if;
end;
$function$;
revoke execute on function public.save_order_payment(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.save_order_payment(uuid,text,boolean) to service_role;
