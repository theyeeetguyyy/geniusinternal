-- =====================================================================
-- Genius OS · 1300 · Receiving goods works for every purchaser
-- receive_purchase also updates cost prices, which some purchasing roles
-- cannot see. Run it as the owner of the function after checking the
-- caller holds inventory.purchase.
-- =====================================================================

begin;

create or replace function public.receive_purchase(p_po_id uuid, p_items jsonb, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_po   public.purchase_orders%rowtype;
  v_line record;
  v_item public.purchase_order_items%rowtype;
  v_wh   uuid;
begin
  if not public.has_perm('inventory.purchase') then
    raise exception 'You need the "Purchasing" permission to receive goods.' using errcode = '42501';
  end if;
  select * into v_po from public.purchase_orders where id = p_po_id for update;
  if not found then raise exception 'Purchase order not found.'; end if;
  if v_po.status in ('cancelled', 'received') then raise exception 'This purchase order is already %.', v_po.status; end if;
  v_wh := coalesce(v_po.warehouse_id, (select id from public.warehouses where is_default limit 1));
  if v_wh is null then raise exception 'Set a default store location first.'; end if;

  for v_line in select (e ->> 'item_id')::uuid as item_id, (e ->> 'qty')::numeric as qty
                  from jsonb_array_elements(p_items) e loop
    if v_line.qty is null or v_line.qty <= 0 then continue; end if;
    select * into v_item from public.purchase_order_items where id = v_line.item_id and po_id = p_po_id;
    if not found then raise exception 'Line % is not on this order.', v_line.item_id; end if;

    insert into public.stock_movements (product_id, warehouse_id, qty, kind, unit_cost, po_id, reference, note, created_by)
    values (v_item.product_id, v_wh, v_line.qty, 'purchase', v_item.unit_cost, p_po_id, v_po.number, p_note, auth.uid());

    update public.purchase_order_items set received_qty = received_qty + v_line.qty where id = v_item.id;

    insert into public.product_costs (product_id, cost_price, last_purchase_price, last_purchase_at, updated_by)
    values (v_item.product_id, v_item.unit_cost, v_item.unit_cost, now(), auth.uid())
    on conflict (product_id) do update
      set last_purchase_price = excluded.last_purchase_price,
          last_purchase_at = excluded.last_purchase_at,
          cost_price = coalesce(public.product_costs.cost_price, excluded.cost_price),
          updated_by = excluded.updated_by;
  end loop;

  update public.purchase_orders po
     set status = case when not exists (select 1 from public.purchase_order_items i
                                         where i.po_id = p_po_id and i.received_qty < i.qty)
                       then 'received' else 'partial' end
   where po.id = p_po_id;
end $$;

revoke execute on function public.receive_purchase(uuid, jsonb, text) from public, anon;
grant execute on function public.receive_purchase(uuid, jsonb, text) to authenticated;

commit;
