-- =====================================================================
-- Genius OS · 0300 · Inventory
-- Product catalogue (its specs and prices feed the quote maker), costs
-- kept in a separate permission-protected table, an append-only stock
-- ledger, suppliers, purchase orders, serial numbers.
-- =====================================================================

begin;

create table public.product_categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  kind       text not null default 'other'
               check (kind in ('panel', 'inverter', 'structure', 'cable', 'protection', 'earthing',
                               'battery', 'meter', 'accessory', 'service', 'other')),
  sort       int not null default 100,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id            uuid primary key default gen_random_uuid(),
  sku           text not null unique,
  name          text not null,
  brand         text,
  model         text,
  category_id   uuid references public.product_categories (id) on delete set null,
  unit          text not null default 'nos' check (unit in ('nos', 'm', 'set', 'kg', 'kwp', 'lot', 'job', 'pair', 'roll', 'box')),
  hsn_code      text,
  gst_rate      numeric(5, 2) not null default 5 check (gst_rate between 0 and 28),
  sell_price    numeric(14, 2),
  mrp           numeric(14, 2),
  specs         jsonb not null default '{}'::jsonb,
  description   text,
  image_url     text,
  datasheet_url text,
  track_stock   boolean not null default true,
  track_serials boolean not null default false,
  reorder_level numeric(12, 2) not null default 0,
  active        boolean not null default true,
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  search        text generated always as (
                  lower(sku || ' ' || name || ' ' || coalesce(brand, '') || ' ' || coalesce(model, ''))) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index products_category_idx on public.products (category_id) where active;
create index products_search_idx on public.products using gin (search extensions.gin_trgm_ops);
create trigger products_updated before update on public.products
  for each row execute function public.tg_set_updated_at();
create trigger products_audit after insert or update or delete on public.products
  for each row execute function public.tg_audit();

-- Cost prices live apart so they can be hidden from sales roles.
create table public.product_costs (
  product_id          uuid primary key references public.products (id) on delete cascade,
  cost_price          numeric(14, 2),
  last_purchase_price numeric(14, 2),
  last_purchase_at    timestamptz,
  updated_by          uuid references public.profiles (id) on delete set null default auth.uid(),
  updated_at          timestamptz not null default now()
);
create trigger product_costs_updated before update on public.product_costs
  for each row execute function public.tg_set_updated_at();
create trigger product_costs_audit after insert or update or delete on public.product_costs
  for each row execute function public.tg_audit();

create table public.product_price_history (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  field      text not null check (field in ('sell_price', 'mrp', 'cost_price', 'purchase_price')),
  old_value  numeric(14, 2),
  new_value  numeric(14, 2),
  changed_by uuid references public.profiles (id) on delete set null default auth.uid(),
  changed_at timestamptz not null default now(),
  note       text
);
create index product_price_history_idx on public.product_price_history (product_id, changed_at desc);

create or replace function public.tg_products_price_history()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.sell_price is not null then
      insert into public.product_price_history (product_id, field, old_value, new_value, note)
      values (new.id, 'sell_price', null, new.sell_price, 'Initial price');
    end if;
    return null;
  end if;
  if new.sell_price is distinct from old.sell_price then
    insert into public.product_price_history (product_id, field, old_value, new_value)
    values (new.id, 'sell_price', old.sell_price, new.sell_price);
  end if;
  if new.mrp is distinct from old.mrp then
    insert into public.product_price_history (product_id, field, old_value, new_value)
    values (new.id, 'mrp', old.mrp, new.mrp);
  end if;
  return null;
end $$;
create trigger products_price_history after insert or update of sell_price, mrp on public.products
  for each row execute function public.tg_products_price_history();

create or replace function public.tg_product_costs_history()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.cost_price is not null then
      insert into public.product_price_history (product_id, field, old_value, new_value)
      values (new.product_id, 'cost_price', null, new.cost_price);
    end if;
    if new.last_purchase_price is not null then
      insert into public.product_price_history (product_id, field, old_value, new_value)
      values (new.product_id, 'purchase_price', null, new.last_purchase_price);
    end if;
    return null;
  end if;
  if new.cost_price is distinct from old.cost_price then
    insert into public.product_price_history (product_id, field, old_value, new_value)
    values (new.product_id, 'cost_price', old.cost_price, new.cost_price);
  end if;
  if new.last_purchase_price is distinct from old.last_purchase_price then
    insert into public.product_price_history (product_id, field, old_value, new_value)
    values (new.product_id, 'purchase_price', old.last_purchase_price, new.last_purchase_price);
  end if;
  return null;
end $$;
create trigger product_costs_history after insert or update on public.product_costs
  for each row execute function public.tg_product_costs_history();

-- ---------------------------------------------------------------------
-- Locations and suppliers
-- ---------------------------------------------------------------------
create table public.warehouses (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  code       text not null unique,
  address    text,
  is_default boolean not null default false,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index warehouses_single_default on public.warehouses (is_default) where is_default;

create table public.suppliers (
  id             uuid primary key default gen_random_uuid(),
  name           text not null unique,
  contact_person text,
  phone          text,
  email          text,
  gstin          text,
  address        text,
  city           text,
  payment_terms  text,
  notes          text,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create trigger suppliers_updated before update on public.suppliers
  for each row execute function public.tg_set_updated_at();
create trigger suppliers_audit after insert or update or delete on public.suppliers
  for each row execute function public.tg_audit();

-- ---------------------------------------------------------------------
-- Purchase orders
-- ---------------------------------------------------------------------
create table public.purchase_orders (
  id            uuid primary key default gen_random_uuid(),
  number        text unique,
  supplier_id   uuid not null references public.suppliers (id),
  warehouse_id  uuid references public.warehouses (id),
  status        text not null default 'draft' check (status in ('draft', 'ordered', 'partial', 'received', 'cancelled')),
  order_date    date not null default public.ist_today(),
  expected_date date,
  supplier_ref  text,
  notes         text,
  subtotal      numeric(14, 2) not null default 0,
  tax           numeric(14, 2) not null default 0,
  total         numeric(14, 2) not null default 0,
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger purchase_orders_updated before update on public.purchase_orders
  for each row execute function public.tg_set_updated_at();
create trigger purchase_orders_audit after insert or update or delete on public.purchase_orders
  for each row execute function public.tg_audit();

create or replace function public.tg_purchase_orders_number()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.number is null or btrim(new.number) = '' then
    new.number := public.next_doc_number('purchase_order');
  end if;
  return new;
end $$;
create trigger purchase_orders_number before insert on public.purchase_orders
  for each row execute function public.tg_purchase_orders_number();

create table public.purchase_order_items (
  id           uuid primary key default gen_random_uuid(),
  po_id        uuid not null references public.purchase_orders (id) on delete cascade,
  product_id   uuid not null references public.products (id),
  description  text,
  qty          numeric(12, 2) not null check (qty > 0),
  unit_cost    numeric(14, 2) not null default 0 check (unit_cost >= 0),
  gst_rate     numeric(5, 2) not null default 5,
  received_qty numeric(12, 2) not null default 0 check (received_qty >= 0),
  sort         int not null default 0
);
create index purchase_order_items_po_idx on public.purchase_order_items (po_id);

-- Keep PO totals right whenever lines change.
create or replace function public.tg_po_items_totals()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_po uuid;
begin
  if tg_op = 'DELETE' then v_po := old.po_id; else v_po := new.po_id; end if;
  update public.purchase_orders po
     set subtotal = t.subtotal, tax = t.tax, total = t.subtotal + t.tax
    from (select coalesce(sum(qty * unit_cost), 0) subtotal,
                 coalesce(sum(qty * unit_cost * gst_rate / 100), 0) tax
            from public.purchase_order_items where po_id = v_po) t
   where po.id = v_po;
  return null;
end $$;
create trigger po_items_totals after insert or update or delete on public.purchase_order_items
  for each row execute function public.tg_po_items_totals();

-- ---------------------------------------------------------------------
-- Stock ledger (append-only). Positive qty = in, negative = out.
-- Corrections are new 'adjustment' rows, never edits.
-- ---------------------------------------------------------------------
create table public.stock_movements (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id),
  warehouse_id uuid not null references public.warehouses (id),
  qty          numeric(12, 2) not null check (qty <> 0),
  kind         text not null check (kind in ('opening', 'purchase', 'issue', 'return', 'adjustment',
                                             'transfer_in', 'transfer_out', 'damage')),
  unit_cost    numeric(14, 2),
  project_id   uuid, -- FK added in 0500
  po_id        uuid references public.purchase_orders (id) on delete set null,
  reference    text,
  note         text,
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  occurred_at  timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create index stock_movements_product_idx on public.stock_movements (product_id, warehouse_id, occurred_at desc);
create index stock_movements_project_idx on public.stock_movements (project_id) where project_id is not null;

create or replace function public.tg_stock_movements_sign()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.kind in ('opening', 'purchase', 'return', 'transfer_in') then
    new.qty := abs(new.qty);
  elsif new.kind in ('issue', 'transfer_out', 'damage') then
    new.qty := -abs(new.qty);
  end if; -- 'adjustment' keeps its sign
  return new;
end $$;
create trigger stock_movements_sign before insert on public.stock_movements
  for each row execute function public.tg_stock_movements_sign();
create trigger stock_movements_audit after insert or delete on public.stock_movements
  for each row execute function public.tg_audit();

-- Current stock per product and location.
create view public.stock_levels with (security_invoker = true) as
select m.product_id,
       m.warehouse_id,
       sum(m.qty) as qty,
       max(m.occurred_at) as last_movement_at
  from public.stock_movements m
 group by m.product_id, m.warehouse_id;

-- Stock per product (all locations) with reorder flag.
create view public.product_stock with (security_invoker = true) as
select p.id as product_id,
       coalesce(sum(m.qty), 0) as qty,
       p.reorder_level,
       (p.track_stock and p.reorder_level > 0 and coalesce(sum(m.qty), 0) <= p.reorder_level) as low
  from public.products p
  left join public.stock_movements m on m.product_id = p.id
 group by p.id, p.reorder_level, p.track_stock;

-- ---------------------------------------------------------------------
-- Serial numbers (panels, inverters) for the warranty registry
-- ---------------------------------------------------------------------
create table public.serial_numbers (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id),
  serial       text not null,
  status       text not null default 'in_stock' check (status in ('in_stock', 'allocated', 'installed', 'returned', 'faulty')),
  warehouse_id uuid references public.warehouses (id),
  project_id   uuid, -- FK added in 0500
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (product_id, serial)
);
create trigger serial_numbers_updated before update on public.serial_numbers
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------
-- Receive goods against a PO: [{ "item_id": uuid, "qty": number }]
create or replace function public.receive_purchase(p_po_id uuid, p_items jsonb, p_note text default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_po   public.purchase_orders%rowtype;
  v_line record;
  v_item public.purchase_order_items%rowtype;
  v_wh   uuid;
begin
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

    insert into public.stock_movements (product_id, warehouse_id, qty, kind, unit_cost, po_id, reference, note)
    values (v_item.product_id, v_wh, v_line.qty, 'purchase', v_item.unit_cost, p_po_id, v_po.number, p_note);

    update public.purchase_order_items set received_qty = received_qty + v_line.qty where id = v_item.id;

    insert into public.product_costs (product_id, cost_price, last_purchase_price, last_purchase_at)
    values (v_item.product_id, v_item.unit_cost, v_item.unit_cost, now())
    on conflict (product_id) do update
      set last_purchase_price = excluded.last_purchase_price,
          last_purchase_at = excluded.last_purchase_at,
          cost_price = coalesce(public.product_costs.cost_price, excluded.cost_price);
  end loop;

  update public.purchase_orders po
     set status = case when not exists (select 1 from public.purchase_order_items i
                                         where i.po_id = p_po_id and i.received_qty < i.qty)
                       then 'received' else 'partial' end
   where po.id = p_po_id;
end $$;

-- Move stock between locations in one step.
create or replace function public.transfer_stock(p_product uuid, p_from uuid, p_to uuid, p_qty numeric, p_note text default null)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_qty is null or p_qty <= 0 then raise exception 'Quantity must be more than zero.'; end if;
  if p_from = p_to then raise exception 'Choose two different locations.'; end if;
  insert into public.stock_movements (product_id, warehouse_id, qty, kind, note)
  values (p_product, p_from, p_qty, 'transfer_out', p_note),
         (p_product, p_to,   p_qty, 'transfer_in',  p_note);
end $$;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.product_categories    enable row level security;
alter table public.products              enable row level security;
alter table public.product_costs         enable row level security;
alter table public.product_price_history enable row level security;
alter table public.warehouses            enable row level security;
alter table public.suppliers             enable row level security;
alter table public.purchase_orders       enable row level security;
alter table public.purchase_order_items  enable row level security;
alter table public.stock_movements       enable row level security;
alter table public.serial_numbers        enable row level security;

-- Catalogue: everyone can read (quotes need it); product admins edit.
create policy "product_categories: read" on public.product_categories for select to authenticated using ((select public.is_active()));
create policy "product_categories: manage" on public.product_categories for all to authenticated
  using ((select public.has_perm('inventory.manage_products'))) with check ((select public.has_perm('inventory.manage_products')));
create policy "products: read" on public.products for select to authenticated using ((select public.is_active()));
create policy "products: manage" on public.products for all to authenticated
  using ((select public.has_perm('inventory.manage_products'))) with check ((select public.has_perm('inventory.manage_products')));

create policy "product_costs: read" on public.product_costs for select to authenticated
  using ((select public.has_perm('inventory.view_costs')));
create policy "product_costs: manage" on public.product_costs for all to authenticated
  using ((select public.has_perm('inventory.view_costs')) and ((select public.has_perm('inventory.manage_products')) or (select public.has_perm('inventory.purchase'))))
  with check ((select public.has_perm('inventory.view_costs')) and ((select public.has_perm('inventory.manage_products')) or (select public.has_perm('inventory.purchase'))));

create policy "product_price_history: read" on public.product_price_history for select to authenticated
  using ((select public.has_perm('inventory.view_costs')) or (field in ('sell_price', 'mrp') and (select public.is_active())));

create policy "warehouses: read" on public.warehouses for select to authenticated using ((select public.is_active()));
create policy "warehouses: manage" on public.warehouses for all to authenticated
  using ((select public.has_perm('inventory.manage_products'))) with check ((select public.has_perm('inventory.manage_products')));

create policy "suppliers: read" on public.suppliers for select to authenticated using ((select public.has_perm('inventory.view')));
create policy "suppliers: manage" on public.suppliers for all to authenticated
  using ((select public.has_perm('inventory.purchase'))) with check ((select public.has_perm('inventory.purchase')));

create policy "purchase_orders: read" on public.purchase_orders for select to authenticated using ((select public.has_perm('inventory.view')));
create policy "purchase_orders: manage" on public.purchase_orders for all to authenticated
  using ((select public.has_perm('inventory.purchase'))) with check ((select public.has_perm('inventory.purchase')));
create policy "purchase_order_items: read" on public.purchase_order_items for select to authenticated using ((select public.has_perm('inventory.view')));
create policy "purchase_order_items: manage" on public.purchase_order_items for all to authenticated
  using ((select public.has_perm('inventory.purchase'))) with check ((select public.has_perm('inventory.purchase')));

-- Ledger: read with inventory.view, write with inventory.adjust, never edited.
create policy "stock_movements: read" on public.stock_movements for select to authenticated using ((select public.has_perm('inventory.view')));
create policy "stock_movements: add" on public.stock_movements for insert to authenticated
  with check ((select public.has_perm('inventory.adjust')) or (kind = 'purchase' and (select public.has_perm('inventory.purchase'))));

create policy "serial_numbers: read" on public.serial_numbers for select to authenticated using ((select public.has_perm('inventory.view')));
create policy "serial_numbers: manage" on public.serial_numbers for all to authenticated
  using ((select public.has_perm('inventory.adjust'))) with check ((select public.has_perm('inventory.adjust')));

commit;
