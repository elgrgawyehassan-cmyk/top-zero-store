-- Manual orders (Messenger / WhatsApp / phone) entered from the admin panel.
alter table orders add column if not exists order_source text not null default 'web';
create or replace function admin_create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q jsonb; o orders; ln jsonb; need int; take int; s record; disc numeric := coalesce(nullif(p->>'discount','')::numeric, 0);
  v_name text := trim(coalesce(p->>'name','')); v_phone text := trim(coalesce(p->>'phone','')); src text := coalesce(nullif(p->>'source',''), 'other');
begin
  if not can_edit('orders') then raise exception 'forbidden'; end if;
  if src not in ('messenger','whatsapp','phone','other') then raise exception 'bad_source'; end if;
  if length(v_name) < 2 then raise exception 'name_required'; end if;
  if v_phone !~ '^\+?[0-9 ]{10,15}$' then raise exception 'phone_invalid'; end if;
  if length(trim(coalesce(p->>'address',''))) < 5 then raise exception 'address_required'; end if;
  if disc < 0 then raise exception 'bad_discount'; end if;
  q := compute_order(p - 'coupon');
  if disc > (q->>'subtotal')::numeric then raise exception 'discount_too_big'; end if;
  insert into orders(user_id, customer_name, phone, governorate, city, address, notes, subtotal, discount, shipping, total, order_source, utm, stock_deducted)
  values (null, v_name, v_phone, p->>'governorate', p->>'city', trim(p->>'address'), p->>'notes',
          (q->>'subtotal')::numeric, disc, (q->>'shipping')::numeric, (q->>'subtotal')::numeric - disc + (q->>'shipping')::numeric, src, jsonb_build_object('manual', true, 'source', src), true)
  returning * into o;
  for ln in select * from jsonb_array_elements(q->'lines') loop
    insert into order_items(order_id, product_id, variant_id, name, color, size, qty, unit_price)
    values (o.id, (ln->>'product_id')::uuid, (ln->>'variant_id')::uuid, ln->>'name_en', ln->>'color', ln->>'size', (ln->>'qty')::int, (ln->>'unit_price')::numeric);
    need := (ln->>'qty')::int;
    for s in select st.warehouse_id, st.qty from stock st join warehouses w on w.id = st.warehouse_id and w.active
             where st.variant_id = (ln->>'variant_id')::uuid and st.qty > 0 order by w.priority desc, st.qty desc for update of st loop
      exit when need = 0;
      take := least(need, s.qty);
      update stock set qty = qty - take where variant_id = (ln->>'variant_id')::uuid and warehouse_id = s.warehouse_id;
      insert into stock_movements(variant_id, warehouse_id, qty_before, qty_after, delta, reason, ref, actor)
      values ((ln->>'variant_id')::uuid, s.warehouse_id, s.qty, s.qty - take, -take, 'sale', 'order:' || o.id, auth.uid());
      need := need - take;
    end loop;
    if need > 0 then raise exception 'out_of_stock:%', ln->>'name_en'; end if;
    update products set sold_count = sold_count + (ln->>'qty')::int where id = (ln->>'product_id')::uuid;
  end loop;
  insert into order_status_log(order_id, from_status, to_status, actor, actor_email, note)
  values (o.id, null, 'pending', auth.uid(), (select email from auth.users where id = auth.uid()), 'manual order (' || src || ')');
  insert into audit_log(actor, actor_email, source, action, entity, entity_id, details)
  values (auth.uid(), (select email from auth.users where id = auth.uid()), 'panel', 'orders.create_manual', 'orders', o.id::text,
          jsonb_build_object('order_no', o.order_no, 'customer', v_name, 'source', src, 'total', o.total, 'discount', disc));
  return jsonb_build_object('order_no', o.order_no, 'total', o.total, 'id', o.id);
end $$;
revoke all on function admin_create_order(jsonb) from public, anon;
grant execute on function admin_create_order(jsonb) to authenticated;
