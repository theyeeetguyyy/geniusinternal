-- =====================================================================
-- Genius OS · 1800 · Purchases and sales: three fixes
--
-- 1. Editing an OLD purchase (say, fixing its bill number) set the items'
--    cost price back to that old bill's rate. Now a purchase sets the cost
--    price only when it is the newest purchase of that item.
-- 2. "Last bought at" (it fills the rate on a new purchase) kept the rate
--    of a purchase that was later changed or deleted. It is now worked out
--    again from the purchases that remain, after every save and delete.
--    Deleting the newest purchase also puts the cost price back to the
--    previous purchase's rate, when the cost price came from that purchase.
-- 3. Changing the date of a purchase or sale left its stock entries on the
--    old date. A date change now takes the entries back on the old date and
--    posts them again on the new one, so the stock ledger matches the bill.
-- Stock quantities were always right; these fix rates and dates.
-- =====================================================================

begin;

-- When an entry for a document dated d happens: now if d is today, else noon IST on d.
create or replace function public.doc_moment(d date)
returns timestamptz language sql stable set search_path = '' as $$
  select case when d = public.ist_today() then now() else (d + time '12:00') at time zone 'Asia/Kolkata' end
$$;

-- ---------------------------------------------------------------------
-- Ledger sync. p_fresh: post as a new document (purchase / issue on the
-- document date) even if it posted before; used after a date change.
-- ---------------------------------------------------------------------
drop function if exists public.sync_stock_doc(uuid);
create or replace function public.sync_stock_doc(p_id uuid, p_fresh boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_doc   public.stock_docs%rowtype;
  v_sign  int;
  v_main  text;
  v_first boolean;
  r       record;
begin
  select * into v_doc from public.stock_docs where id = p_id;
  if not found then return; end if;
  v_sign := case when v_doc.kind = 'purchase' then 1 else -1 end;
  v_main := case when v_doc.kind = 'purchase' then 'purchase' else 'issue' end;
  -- Nothing posted yet = a new document; anything later is a change to it.
  v_first := p_fresh or not exists (select 1 from public.stock_movements where doc_id = p_id);
  for r in
    with want as (
      select l.product_id, sum(l.qty) * v_sign as qty,
             case when v_doc.kind = 'purchase' then round(sum(l.qty * coalesce(l.rate, 0)) / nullif(sum(l.qty), 0), 2) end as unit_cost
        from public.stock_doc_lines l
        join public.products p on p.id = l.product_id
       where l.doc_id = p_id and p.track_stock
       group by l.product_id
    ), have as (
      select m.product_id, m.warehouse_id, m.project_id, sum(m.qty) as qty
        from public.stock_movements m
       where m.doc_id = p_id
       group by m.product_id, m.warehouse_id, m.project_id
    ), target as (
      select w.product_id, v_doc.warehouse_id as warehouse_id, v_doc.project_id as project_id, w.qty, w.unit_cost from want w
    )
    select coalesce(t.product_id, h.product_id) as product_id,
           coalesce(t.warehouse_id, h.warehouse_id) as warehouse_id,
           case when t.product_id is not null then t.project_id else h.project_id end as project_id,
           coalesce(t.qty, 0) - coalesce(h.qty, 0) as diff,
           t.unit_cost
      from target t
      full join have h
        on h.product_id = t.product_id and h.warehouse_id = t.warehouse_id and h.project_id is not distinct from t.project_id
  loop
    continue when r.diff = 0;
    if v_first then
      insert into public.stock_movements (product_id, warehouse_id, qty, kind, unit_cost, project_id, doc_id, reference, created_by, occurred_at)
      values (r.product_id, r.warehouse_id, r.diff, v_main, r.unit_cost, r.project_id, p_id, v_doc.number, auth.uid(), public.doc_moment(v_doc.doc_date));
    else
      -- A change to an existing document: a dated-now correction, linked to it.
      insert into public.stock_movements (product_id, warehouse_id, qty, kind, unit_cost, project_id, doc_id, reference, note, created_by)
      values (r.product_id, r.warehouse_id, r.diff, 'adjustment', r.unit_cost, r.project_id, p_id, v_doc.number,
              v_doc.number || ' changed', auth.uid());
    end if;
  end loop;
end $$;
revoke execute on function public.sync_stock_doc(uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- "Last bought at": the rate on the newest remaining purchase of each item.
-- ---------------------------------------------------------------------
create or replace function public.refresh_last_purchase(p_products uuid[])
returns void language sql security definer set search_path = '' as $$
  update public.product_costs pc
     set last_purchase_price = lp.rate,
         last_purchase_at = lp.at,
         updated_by = auth.uid()
    from (
      select u.pid, x.rate, x.at
        from (select distinct unnest(p_products) as pid) u
        left join lateral (
          select l.rate, (d.doc_date + time '12:00') at time zone 'Asia/Kolkata' as at
            from public.stock_doc_lines l
            join public.stock_docs d on d.id = l.doc_id
           where d.kind = 'purchase' and l.product_id = u.pid and l.rate > 0
           order by d.doc_date desc, d.created_at desc, l.sort desc
           limit 1
        ) x on true
    ) lp
   where pc.product_id = lp.pid
     and (pc.last_purchase_price is distinct from lp.rate or pc.last_purchase_at is distinct from lp.at)
$$;
revoke execute on function public.refresh_last_purchase(uuid[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Save a purchase / sale (same inputs and checks as 1700).
-- ---------------------------------------------------------------------
create or replace function public.save_stock_doc(p_id uuid, p_doc jsonb, p_lines jsonb, p_update_costs boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_doc      public.stock_docs%rowtype;
  v_kind     text;
  v_wh       uuid;
  v_project  uuid := nullif(p_doc ->> 'project_id', '')::uuid;
  v_name     text := nullif(btrim(p_doc ->> 'customer_name'), '');
  v_date     date := coalesce(nullif(p_doc ->> 'doc_date', '')::date, public.ist_today());
  v_old_date date;
  v_before   uuid[] := '{}';
  v_line     jsonb;
  v_i        int := 0;
  v_qty      numeric;
  v_rate     numeric;
  v_gst      numeric;
  v_product  uuid;
  v_newest   boolean;
  r          record;
begin
  if not public.is_active() then
    raise exception 'Your account is switched off.' using errcode = '42501';
  end if;

  if p_id is not null then
    select * into v_doc from public.stock_docs where id = p_id for update;
    if not found then raise exception 'This entry no longer exists.' using errcode = 'P0002'; end if;
    v_kind := v_doc.kind;
    v_old_date := v_doc.doc_date;
    select coalesce(array_agg(distinct product_id), '{}') into v_before from public.stock_doc_lines where doc_id = p_id;
  else
    v_kind := p_doc ->> 'kind';
  end if;

  if v_kind = 'purchase' then
    if not public.has_perm('inventory.purchase') then
      raise exception 'You need the "Purchases" permission.' using errcode = '42501';
    end if;
  elsif v_kind = 'sale' then
    if not public.has_perm('inventory.adjust') then
      raise exception 'You need the "Move stock" permission.' using errcode = '42501';
    end if;
  else
    raise exception 'Unknown entry type.';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Add at least one item.';
  end if;

  v_wh := coalesce(nullif(p_doc ->> 'warehouse_id', '')::uuid, (select id from public.warehouses where is_default limit 1));
  if v_wh is null then
    raise exception 'Set a default godown first (Inventory > Setup).';
  end if;

  if v_kind = 'sale' then
    if v_project is not null and v_name is null then
      select client_name into v_name from public.projects where id = v_project;
    end if;
    if v_project is null and v_name is null then
      raise exception 'Choose a project or type the customer name.';
    end if;
  end if;

  if p_id is null then
    insert into public.stock_docs (kind, number, doc_date, warehouse_id, supplier_id, bill_no, project_id, customer_name, notes)
    values (v_kind, public.next_doc_number(v_kind), v_date, v_wh,
            case when v_kind = 'purchase' then nullif(p_doc ->> 'supplier_id', '')::uuid end,
            nullif(btrim(p_doc ->> 'bill_no'), ''),
            case when v_kind = 'sale' then v_project end,
            case when v_kind = 'sale' then v_name end,
            nullif(btrim(p_doc ->> 'notes'), ''))
    returning * into v_doc;
  else
    update public.stock_docs
       set doc_date = v_date,
           warehouse_id = v_wh,
           supplier_id = case when v_kind = 'purchase' then nullif(p_doc ->> 'supplier_id', '')::uuid end,
           bill_no = nullif(btrim(p_doc ->> 'bill_no'), ''),
           project_id = case when v_kind = 'sale' then v_project end,
           customer_name = case when v_kind = 'sale' then v_name end,
           notes = nullif(btrim(p_doc ->> 'notes'), ''),
           updated_by = auth.uid(),
           updated_at = now()
     where id = p_id
    returning * into v_doc;
  end if;

  delete from public.stock_doc_lines where doc_id = v_doc.id;
  for v_line in select e from jsonb_array_elements(p_lines) e loop
    v_i := v_i + 1;
    v_product := nullif(v_line ->> 'product_id', '')::uuid;
    if v_product is null or not exists (select 1 from public.products where id = v_product) then
      raise exception 'Line %: choose an item.', v_i;
    end if;
    v_qty := nullif(v_line ->> 'qty', '')::numeric;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Line %: quantity must be more than zero.', v_i;
    end if;
    if v_kind = 'purchase' then
      v_rate := coalesce(nullif(v_line ->> 'rate', '')::numeric, 0);
      v_gst := coalesce(nullif(v_line ->> 'gst_rate', '')::numeric, (select gst_rate from public.products where id = v_product), 0);
      if v_rate < 0 then raise exception 'Line %: rate cannot be negative.', v_i; end if;
      if v_gst < 0 or v_gst > 100 then raise exception 'Line %: GST must be between 0 and 100.', v_i; end if;
    else
      v_rate := null;
      v_gst := null;
    end if;
    insert into public.stock_doc_lines (doc_id, product_id, qty, rate, gst_rate, note, sort)
    values (v_doc.id, v_product, v_qty, v_rate, v_gst, nullif(btrim(v_line ->> 'note'), ''), v_i);
  end loop;

  update public.stock_docs d
     set subtotal = t.sub, tax = t.tax, total = t.sub + t.tax, item_count = t.n
    from (select coalesce(sum(qty * coalesce(rate, 0)), 0) as sub,
                 coalesce(sum(qty * coalesce(rate, 0) * coalesce(gst_rate, 0) / 100), 0) as tax,
                 count(*)::int as n
            from public.stock_doc_lines where doc_id = v_doc.id) t
   where d.id = v_doc.id;

  if v_old_date is not null and v_old_date <> v_doc.doc_date then
    -- Date changed: take the stock back on the old date, then post it again on the new one.
    for r in
      select product_id, warehouse_id, project_id, sum(qty) as qty
        from public.stock_movements
       where doc_id = v_doc.id
       group by product_id, warehouse_id, project_id
      having sum(qty) <> 0
    loop
      insert into public.stock_movements (product_id, warehouse_id, qty, kind, project_id, doc_id, reference, note, created_by, occurred_at)
      values (r.product_id, r.warehouse_id, -r.qty, 'adjustment', r.project_id, v_doc.id, v_doc.number,
              v_doc.number || ' moved to ' || to_char(v_doc.doc_date, 'DD Mon YYYY'), auth.uid(), public.doc_moment(v_old_date));
    end loop;
    perform public.sync_stock_doc(v_doc.id, true);
  else
    perform public.sync_stock_doc(v_doc.id, false);
  end if;

  if v_kind = 'purchase' then
    -- Cost price: from this purchase only if it is the newest purchase of the item
    -- (fixing an old bill must not bring back an old rate). A first rate is always kept.
    for r in
      select distinct on (l.product_id) l.product_id, l.rate
        from public.stock_doc_lines l
       where l.doc_id = v_doc.id and l.rate > 0
       order by l.product_id, l.sort desc
    loop
      v_newest := not exists (
        select 1
          from public.stock_doc_lines l2
          join public.stock_docs d2 on d2.id = l2.doc_id
         where d2.kind = 'purchase' and d2.id <> v_doc.id and l2.product_id = r.product_id and l2.rate > 0
           and (d2.doc_date, d2.created_at) > (v_doc.doc_date, v_doc.created_at));
      insert into public.product_costs (product_id, cost_price, updated_by)
      values (r.product_id, r.rate, auth.uid())
      on conflict (product_id) do update
        set cost_price = case when p_update_costs and v_newest then excluded.cost_price
                              else coalesce(public.product_costs.cost_price, excluded.cost_price) end,
            updated_by = excluded.updated_by;
    end loop;
    perform public.refresh_last_purchase(v_before || array(select product_id from public.stock_doc_lines where doc_id = v_doc.id));
  end if;

  return v_doc.id;
end $$;
revoke execute on function public.save_stock_doc(uuid, jsonb, jsonb, boolean) from public, anon;
grant execute on function public.save_stock_doc(uuid, jsonb, jsonb, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- Delete: stock goes back (as before), "last bought at" is worked out again,
-- and a cost price that came from this (newest) purchase goes back to the previous one.
-- ---------------------------------------------------------------------
create or replace function public.delete_stock_doc(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_doc      public.stock_docs%rowtype;
  v_products uuid[];
  v_revert   uuid[] := '{}';
  r          record;
begin
  select * into v_doc from public.stock_docs where id = p_id for update;
  if not found then return; end if;
  if (v_doc.kind = 'purchase' and not public.has_perm('inventory.purchase'))
     or (v_doc.kind = 'sale' and not public.has_perm('inventory.adjust')) then
    raise exception 'You do not have permission to delete this entry.' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct product_id), '{}') into v_products from public.stock_doc_lines where doc_id = p_id;
  if v_doc.kind = 'purchase' then
    -- Items whose cost price is this purchase's rate and that have no newer purchase.
    select coalesce(array_agg(x.product_id), '{}') into v_revert
      from (select distinct on (l.product_id) l.product_id, l.rate
              from public.stock_doc_lines l
             where l.doc_id = p_id and l.rate > 0
             order by l.product_id, l.sort desc) x
      join public.product_costs pc on pc.product_id = x.product_id and pc.cost_price = x.rate
     where not exists (
       select 1 from public.stock_doc_lines l2 join public.stock_docs d2 on d2.id = l2.doc_id
        where d2.kind = 'purchase' and d2.id <> p_id and l2.product_id = x.product_id and l2.rate > 0
          and (d2.doc_date, d2.created_at) > (v_doc.doc_date, v_doc.created_at));
  end if;
  for r in
    select product_id, warehouse_id, project_id, sum(qty) as qty
      from public.stock_movements
     where doc_id = p_id
     group by product_id, warehouse_id, project_id
    having sum(qty) <> 0
  loop
    insert into public.stock_movements (product_id, warehouse_id, qty, kind, project_id, doc_id, reference, note, created_by)
    values (r.product_id, r.warehouse_id, -r.qty, 'adjustment', r.project_id, p_id, v_doc.number, v_doc.number || ' deleted', auth.uid());
  end loop;
  delete from public.stock_docs where id = p_id;
  if v_doc.kind = 'purchase' then
    perform public.refresh_last_purchase(v_products);
    -- Back to the rate of the purchase that is now the newest (kept if there is none).
    update public.product_costs pc
       set cost_price = pc.last_purchase_price, updated_by = auth.uid()
     where pc.product_id = any (v_revert)
       and pc.last_purchase_price is not null
       and pc.cost_price is distinct from pc.last_purchase_price;
  end if;
end $$;
revoke execute on function public.delete_stock_doc(uuid) from public, anon;
grant execute on function public.delete_stock_doc(uuid) to authenticated;

commit;
