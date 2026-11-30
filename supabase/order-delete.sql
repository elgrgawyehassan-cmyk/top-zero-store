-- Delete an order completely. Owner, or staff with explicit perms.orders_delete = 'edit'.
-- Gives stock back if the order was not already cancelled/returned, writes an audit entry first.
create or replace function delete_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; m record; allowed boolean;
begin
  select exists(select 1 from staff s where s.user_id = auth.uid() and s.active and (s.role = 'owner' or (s.role = 'staff' and s.perms->>'orders_delete' = 'edit'))) into allowed;
  if not allowed then raise exception 'forbidden'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.stock_deducted and not o.stock_restored then
    for m in select variant_id, warehouse_id, -delta as qty from stock_movements where ref = 'order:' || o.id and reason = 'sale' loop
      update stock set qty = qty + m.qty where variant_id = m.variant_id and warehouse_id = m.warehouse_id;
      insert into stock_movements(variant_id, warehouse_id, qty_before, qty_after, delta, reason, ref, actor)
      select m.variant_id, m.warehouse_id, s.qty - m.qty, s.qty, m.qty, 'cancel', 'order:' || o.id, auth.uid()
      from stock s where s.variant_id = m.variant_id and s.warehouse_id = m.warehouse_id;
    end loop;
    update products pr set sold_count = greatest(0, sold_count - i.qty) from order_items i where i.order_id = o.id and i.product_id = pr.id;
  end if;
  insert into audit_log(actor, actor_email, source, action, entity, entity_id, details)
  values (auth.uid(), (select email from auth.users where id = auth.uid()), 'panel', 'orders.delete', 'orders', o.id::text,
          jsonb_build_object('order_no', o.order_no, 'customer', o.customer_name, 'phone', o.phone, 'total', o.total, 'status', o.status,
                             'stock_restored', (o.stock_deducted and not o.stock_restored)));
  delete from orders where id = o.id;
end $$;
revoke all on function delete_order(uuid) from public, anon;
grant execute on function delete_order(uuid) to authenticated;
