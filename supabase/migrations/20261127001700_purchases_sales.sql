-- =====================================================================
-- Genius OS · 1700 · Inventory as purchases and sales
-- The godown is filled by Purchases (supplier bills) and emptied by Sales
-- (material sent to a customer or project). Each document posts its own
-- rows to the append-only stock ledger; editing a document posts only the
-- difference, deleting it posts the reversal. Nothing in the ledger is
-- ever edited or removed.
--
-- Also: product codes (SKU) are numbered automatically, GST defaults to
-- 18% and accepts any rate, and the unused purchase-order flow is removed
-- (it never had rows; the guard below stops the migration if it does).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Guard: purchase orders were never used. Stop if that changed.
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from public.purchase_orders) then
    raise exception 'purchase_orders has rows: move them to purchases before this migration';
  end if;
  if exists (select 1 from public.stock_movements where po_id is not null) then
    raise exception 'stock_movements rows point at purchase orders: move them first';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. Products: automatic SKU numbers, GST 18% by default, any rate.
-- ---------------------------------------------------------------------
-- Next free number after the highest all-digit SKU (codes like "ADN-600" are ignored).
create or replace function public.next_product_sku()
returns text language sql volatile security definer set search_path = '' as $$
  select (coalesce(max(case when sku ~ '^[0-9]{1,15}$' then sku::bigint end), 0) + 1)::text
    from public.products
$$;
revoke execute on function public.next_product_sku() from public, anon;
grant execute on function public.next_product_sku() to authenticated;

create or replace function public.tg_products_sku()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.sku := upper(btrim(coalesce(new.sku, '')));
  if new.sku = '' then
    -- One automatic number at a time, so two people adding items never collide.
    perform pg_advisory_xact_lock(hashtext('public.products.sku'));
    new.sku := public.next_product_sku();
  end if;
  return new;
end $$;
create trigger products_sku before insert or update of sku on public.products
  for each row execute function public.tg_products_sku();

alter table public.products alter column sku set default '';
alter table public.products alter column gst_rate set default 18;
alter table public.products drop constraint products_gst_rate_check;
alter table public.products add constraint products_gst_rate_check check (gst_rate between 0 and 100);

-- ---------------------------------------------------------------------
-- 2. Purchases and sales
-- ---------------------------------------------------------------------
create table public.stock_docs (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('purchase', 'sale')),
  number        text unique,
  doc_date      date not null default public.ist_today(),
  warehouse_id  uuid not null references public.warehouses (id),
  supplier_id   uuid references public.suppliers (id) on delete set null,   -- purchases
  bill_no       text,                                                       -- supplier bill / challan number
  project_id    uuid references public.projects (id) on delete set null,    -- sales
  customer_name text,                                                       -- sales (copied from the project when one is chosen)
  notes         text,
  subtotal      numeric(14, 2) not null default 0,  -- purchases: before GST
  tax           numeric(14, 2) not null default 0,
  total         numeric(14, 2) not null default 0,
  item_count    int not null default 0,
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  updated_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index stock_docs_kind_date_idx on public.stock_docs (kind, doc_date desc);
create index stock_docs_project_idx on public.stock_docs (project_id) where project_id is not null;
create index stock_docs_supplier_idx on public.stock_docs (supplier_id) where supplier_id is not null;
create trigger stock_docs_audit after insert or update or delete on public.stock_docs
  for each row execute function public.tg_audit();

create table public.stock_doc_lines (
  id         uuid primary key default gen_random_uuid(),
  doc_id     uuid not null references public.stock_docs (id) on delete cascade,
  product_id uuid not null references public.products (id),
  qty        numeric(12, 2) not null check (qty > 0),
  rate       numeric(14, 2) check (rate >= 0),               -- purchases: rate per unit before GST
  gst_rate   numeric(5, 2) check (gst_rate between 0 and 100), -- purchases
  note       text,
  sort       int not null default 0
);
create index stock_doc_lines_doc_idx on public.stock_doc_lines (doc_id, sort);
create index stock_doc_lines_product_idx on public.stock_doc_lines (product_id);

alter table public.stock_movements add column doc_id uuid references public.stock_docs (id) on delete set null;
create index stock_movements_doc_idx on public.stock_movements (doc_id) where doc_id is not null;

insert into public.doc_sequences (key, prefix, next_value, pad) values
  ('purchase', 'PUR/{fy}/', 1, 3),
  ('sale',     'SAL/{fy}/', 1, 3)
on conflict (key) do nothing;

-- Post the difference between what a document says and what the ledger
-- already holds for it, per product × godown × project.
create or replace function public.sync_stock_doc(p_id uuid)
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
  v_first := not exists (select 1 from public.stock_movements where doc_id = p_id);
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
      -- First posting: dated on the document date.
      insert into public.stock_movements (product_id, warehouse_id, qty, kind, unit_cost, project_id, doc_id, reference, created_by, occurred_at)
      values (r.product_id, r.warehouse_id, r.diff, v_main, r.unit_cost, r.project_id, p_id, v_doc.number, auth.uid(),
              case when v_doc.doc_date = public.ist_today() then now()
                   else (v_doc.doc_date + time '12:00') at time zone 'Asia/Kolkata' end);
    else
      -- A change to an existing document: a dated-now correction, linked to it.
      insert into public.stock_movements (product_id, warehouse_id, qty, kind, unit_cost, project_id, doc_id, reference, note, created_by)
      values (r.product_id, r.warehouse_id, r.diff, 'adjustment', r.unit_cost, r.project_id, p_id, v_doc.number,
              v_doc.number || ' changed', auth.uid());
    end if;
  end loop;
end $$;
revoke execute on function public.sync_stock_doc(uuid) from public, anon, authenticated;

-- Create or update a purchase / sale with its lines in one step.
-- p_doc:   { kind, doc_date, warehouse_id, supplier_id, bill_no, project_id, customer_name, notes }
-- p_lines: [{ product_id, qty, rate, gst_rate, note }]
-- p_update_costs: purchases only; also make these rates the items' cost price.
create or replace function public.save_stock_doc(p_id uuid, p_doc jsonb, p_lines jsonb, p_update_costs boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_doc     public.stock_docs%rowtype;
  v_kind    text;
  v_wh      uuid;
  v_project uuid := nullif(p_doc ->> 'project_id', '')::uuid;
  v_name    text := nullif(btrim(p_doc ->> 'customer_name'), '');
  v_date    date := coalesce(nullif(p_doc ->> 'doc_date', '')::date, public.ist_today());
  v_line    jsonb;
  v_i       int := 0;
  v_qty     numeric;
  v_rate    numeric;
  v_gst     numeric;
  v_product uuid;
  r         record;
begin
  if not public.is_active() then
    raise exception 'Your account is switched off.' using errcode = '42501';
  end if;

  if p_id is not null then
    select * into v_doc from public.stock_docs where id = p_id for update;
    if not found then raise exception 'This entry no longer exists.' using errcode = 'P0002'; end if;
    v_kind := v_doc.kind;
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

  perform public.sync_stock_doc(v_doc.id);

  -- Purchases keep the last bought rate; optionally the cost price too.
  if v_kind = 'purchase' then
    for r in
      select distinct on (l.product_id) l.product_id, l.rate
        from public.stock_doc_lines l
       where l.doc_id = v_doc.id and l.rate > 0
       order by l.product_id, l.sort desc
    loop
      insert into public.product_costs (product_id, cost_price, last_purchase_price, last_purchase_at, updated_by)
      values (r.product_id, r.rate, r.rate, (v_doc.doc_date + time '12:00') at time zone 'Asia/Kolkata', auth.uid())
      on conflict (product_id) do update
        set last_purchase_price = case when public.product_costs.last_purchase_at is null
                                         or excluded.last_purchase_at >= public.product_costs.last_purchase_at
                                       then excluded.last_purchase_price else public.product_costs.last_purchase_price end,
            last_purchase_at = greatest(coalesce(public.product_costs.last_purchase_at, excluded.last_purchase_at), excluded.last_purchase_at),
            cost_price = case when p_update_costs then excluded.cost_price
                              else coalesce(public.product_costs.cost_price, excluded.cost_price) end,
            updated_by = excluded.updated_by;
    end loop;
  end if;

  return v_doc.id;
end $$;
revoke execute on function public.save_stock_doc(uuid, jsonb, jsonb, boolean) from public, anon;
grant execute on function public.save_stock_doc(uuid, jsonb, jsonb, boolean) to authenticated;

-- Delete a purchase / sale: its stock goes back, the ledger keeps the history.
create or replace function public.delete_stock_doc(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_doc public.stock_docs%rowtype;
  r     record;
begin
  select * into v_doc from public.stock_docs where id = p_id for update;
  if not found then return; end if;
  if (v_doc.kind = 'purchase' and not public.has_perm('inventory.purchase'))
     or (v_doc.kind = 'sale' and not public.has_perm('inventory.adjust')) then
    raise exception 'You do not have permission to delete this entry.' using errcode = '42501';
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
end $$;
revoke execute on function public.delete_stock_doc(uuid) from public, anon;
grant execute on function public.delete_stock_doc(uuid) to authenticated;

-- RLS: read here, write only through the two functions above.
alter table public.stock_docs      enable row level security;
alter table public.stock_doc_lines enable row level security;

create policy "stock_docs: read" on public.stock_docs for select to authenticated
  using ((kind = 'sale' and (select public.has_perm('inventory.view')))
      or (kind = 'purchase' and ((select public.has_perm('inventory.purchase')) or (select public.has_perm('inventory.view_costs')))));
create policy "stock_doc_lines: read" on public.stock_doc_lines for select to authenticated
  using (exists (select 1 from public.stock_docs d where d.id = doc_id));

-- Direct ledger entries (opening stock, corrections, damage, transfers) need "Move stock".
drop policy "stock_movements: add" on public.stock_movements;
create policy "stock_movements: add" on public.stock_movements for insert to authenticated
  with check ((select public.has_perm('inventory.adjust')));

-- ---------------------------------------------------------------------
-- 3. Remove the purchase-order flow (replaced by purchases).
-- ---------------------------------------------------------------------
drop function if exists public.receive_purchase(uuid, jsonb, text);
alter table public.stock_movements drop column po_id;
drop table public.purchase_order_items;
drop table public.purchase_orders;
drop function if exists public.tg_po_items_totals();
drop function if exists public.tg_purchase_orders_number();
delete from public.doc_sequences where key = 'purchase_order';

-- ---------------------------------------------------------------------
-- 4. Plain wording for the inventory permissions.
-- ---------------------------------------------------------------------
update public.permissions set label = 'See stock', description = 'See stock, sales and the stock ledger.' where key = 'inventory.view';
update public.permissions set label = 'Manage products', description = 'Add and edit items, cost prices, categories and godowns.' where key = 'inventory.manage_products';
update public.permissions set label = 'See cost prices', description = 'See cost prices, purchase rates and the value of stock.' where key = 'inventory.view_costs';
update public.permissions set label = 'Move stock', description = 'Record sales (material sent to customers and projects), opening stock, corrections and transfers.' where key = 'inventory.adjust';
update public.permissions set label = 'Purchases', description = 'Record purchases (stock coming into the godown) and manage suppliers. Shows purchase rates.' where key = 'inventory.purchase';

commit;
