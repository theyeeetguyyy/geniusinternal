-- =====================================================================
-- RLS + business-rule smoke test. Runs in ONE transaction and ROLLS BACK:
-- nothing is left behind. Run: node scripts/sql.mjs -f supabase/tests/rls_smoke.sql
-- Every block prints "PASS ..." or stops with the failing assertion.
-- =====================================================================
begin;

-- Test people: owner (first user), two sales executives.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner@test.invalid', '', '{"full_name":"Test Owner"}', now(), now(), now()),
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sales1@test.invalid', '', '{"full_name":"Sales One"}', now(), now(), now()),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sales2@test.invalid', '', '{"full_name":"Sales Two"}', now(), now(), now());

-- Works on a database that already has people: roles are set explicitly here.
do $$
declare r record;
begin
  select ro.name, p.takes_calls, p.employee_code into r from public.profiles p join public.roles ro on ro.id = p.role_id
   where p.id = '00000000-0000-4000-8000-0000000000b1';
  if (select count(*) from public.profiles where id <> all (array['00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b1','00000000-0000-4000-8000-0000000000b2']::uuid[])) > 0 then
    assert r.name = 'Sales Executive', 'new person gets the default role, got ' || coalesce(r.name, 'null');
    assert r.takes_calls, 'sales executive takes calls by default';
  end if;
  assert r.employee_code like 'GS-%', 'employee code assigned';
  update public.profiles set role_id = (select id from public.roles where is_owner), takes_calls = false
   where id = '00000000-0000-4000-8000-0000000000a1';
  update public.profiles set role_id = (select id from public.roles where name = 'Sales Executive'), takes_calls = true
   where id in ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000b2');
  raise notice 'PASS profiles: default role, calls flag, employee codes';
end $$;

-- ---------- as Sales One ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);

do $$
declare v_id uuid; v_phone text; v_n int;
begin
  insert into public.leads (name, phone) values ('Ramesh Verma', '98260 11111') returning id, phone into v_id, v_phone;
  assert v_phone = '+919826011111', 'phone normalised, got ' || v_phone;
  begin
    insert into public.leads (name, phone) values ('Duplicate', '+91 98260-11111');
    assert false, 'duplicate phone must fail';
  exception when unique_violation then null;
  end;
  begin
    insert into public.leads (name, phone, assigned_to) values ('For other', '9826022222', '00000000-0000-4000-8000-0000000000b2');
    assert false, 'assigning to others without permission must fail';
  exception when insufficient_privilege then null;
  end;
  perform public.log_call(v_id, 'interested', 120, 'Bill 4500, wants 5 kW', 'outbound', null, 'hot', null,
                          now() + interval '1 day', 'call', null);
  select call_count into v_n from public.leads where id = v_id;
  assert v_n = 1, 'call_count 1';
  assert (select next_follow_up_at is not null from public.leads where id = v_id), 'follow-up date set from task';
  assert (select count(*) from public.activities where lead_id = v_id and type = 'call') = 1, 'call activity visible';
  begin
    update public.profiles set role_id = (select id from public.roles where name = 'Manager') where id = auth.uid();
    assert false, 'self role change must fail';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.stock_movements (product_id, warehouse_id, qty, kind)
    select p.id, w.id, 10, 'opening' from public.products p, public.warehouses w limit 1;
    assert false, 'sales cannot move stock';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_stock_doc(null, '{"kind":"purchase"}', '[{"product_id":"00000000-0000-0000-0000-000000000000","qty":1}]');
    assert false, 'sales cannot record purchases';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_stock_doc(null, '{"kind":"sale","customer_name":"X"}', '[{"product_id":"00000000-0000-0000-0000-000000000000","qty":1}]');
    assert false, 'sales cannot record material out';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.product_costs) = 0, 'costs hidden from sales';
  assert (select count(*) from public.products) >= 14, 'catalogue visible to sales';
  raise notice 'PASS sales: create lead, normalise phone, dedupe, log_call, follow-up, guards';
end $$;

do $$
declare v_q uuid; v_num text; v_lead uuid; v_stage text;
begin
  select id into v_lead from public.leads where phone = '+919826011111';
  insert into public.quotes (lead_id, client_name, kwp, total, net, data)
  values (v_lead, 'Ramesh Verma', 5.4, 320000, 242000, '{"meta":{"validDays":15}}') returning id, number into v_q, v_num;
  assert v_num ~ '^GSS/[0-9]{2}/[0-9]{4}$', 'quote number in series format, got ' || v_num;
  update public.quotes set status = 'sent' where id = v_q;
  select s.key into v_stage from public.leads l join public.pipeline_stages s on s.id = l.stage_id where l.id = v_lead;
  assert v_stage = 'quotation', 'sent quote moves lead to quotation stage, got ' || v_stage;
  assert (select valid_until = issue_date + 15 from public.quotes where id = v_q), 'validity from data';
  raise notice 'PASS quotes: numbering %, send moves pipeline, validity', v_num;
end $$;

do $$
declare n int;
begin
  select count(*) into n from public.team_performance(public.ist_today(), public.ist_today());
  assert n = 1, 'sales sees only own performance row, got ' || n;
  assert (select calls from public.team_performance(public.ist_today(), public.ist_today())) = 1, 'one call counted';
  raise notice 'PASS reporting: own row only';
end $$;

-- ---------- as Sales Two: cannot see Sales One's work ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
do $$
begin
  assert (select count(*) from public.leads) = 0, 'sales two must not see sales one lead';
  assert (select count(*) from public.quotes) = 0, 'sales two must not see quotes of sales one';
  assert (select count(*) from public.activities where body = 'Bill 4500, wants 5 kW') = 0, 'sales two must not see sales one''s call notes';
  raise notice 'PASS isolation: sales two sees nothing of sales one';
end $$;

-- ---------- as Owner ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
do $$
declare v_lead uuid; v_q uuid; v_p uuid; v_code text; v_status text; n int; v_item uuid;
begin
  assert (select count(*) from public.leads where phone = '+919826011111') = 1, 'owner sees all leads';
  select id into v_lead from public.leads where phone = '+919826011111';
  update public.leads set assigned_to = '00000000-0000-4000-8000-0000000000b2' where id = v_lead;
  select id into v_q from public.quotes where lead_id = v_lead limit 1;
  v_p := public.convert_quote_to_project(v_q);
  select code into v_code from public.projects where id = v_p;
  assert v_code ~ '^GSP/[0-9]{2}/[0-9]{3}$', 'project code, got ' || v_code;
  select status into v_status from public.leads where id = v_lead;
  assert v_status = 'won', 'lead won after conversion, got ' || v_status;
  -- A fresh item, so the test does not depend on items the owner may have changed.
  insert into public.products (name, unit) values ('Test panel 600', 'nos') returning id into v_item;
  insert into public.stock_movements (product_id, warehouse_id, qty, kind, unit_cost)
  select v_item, w.id, 50, 'opening', 11000 from public.warehouses w where w.code = 'MAIN';
  insert into public.stock_movements (product_id, warehouse_id, qty, kind, project_id)
  select v_item, w.id, 9, 'issue', v_p from public.warehouses w where w.code = 'MAIN';
  assert (select s.qty from public.product_stock s where s.product_id = v_item) = 41, 'stock 50 - 9 = 41';
  select count(*) into n from public.team_performance(public.ist_today(), public.ist_today())
   where user_id in ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000b2');
  assert n = 3, 'owner sees all test people, got ' || n;
  assert (public.dashboard_kpis(public.ist_today(), public.ist_today()) ->> 'quotes_sent')::int >= 1, 'kpi quotes_sent';
  assert (select count(*) from public.audit_log) > 0, 'audit log written';
  assert jsonb_array_length(public.my_access() -> 'permissions') = (select count(*) from public.permissions),
         'owner has every permission';
  raise notice 'PASS owner: sees all, reassigns, converts quote to project %, stock ledger, team stats, audit', v_code;
end $$;

-- Inventory: automatic SKU, purchases fill the godown, sales empty it,
-- edits post only the difference, deletes reverse, the ledger keeps everything.
do $$
declare v_item uuid; v_sku text; v_sku2 text; v_pur uuid; v_sale uuid; v_proj uuid; v_num text;
begin
  insert into public.products (name, unit) values ('Test clamp', 'nos') returning id, sku into v_item, v_sku;
  assert v_sku ~ '^[0-9]+$', 'automatic numeric SKU, got ' || v_sku;
  insert into public.products (name, unit, sku) values ('Test clamp 2', 'nos', '  ') returning sku into v_sku2;
  assert v_sku2::bigint = v_sku::bigint + 1, 'next SKU is one more, got ' || v_sku2;
  assert (select gst_rate from public.products where id = v_item) = 18, 'GST defaults to 18%';

  v_pur := public.save_stock_doc(null, '{"kind":"purchase","bill_no":"B-1"}',
    jsonb_build_array(jsonb_build_object('product_id', v_item, 'qty', 500, 'rate', 17, 'gst_rate', 18)));
  select number into v_num from public.stock_docs where id = v_pur;
  assert v_num ~ '^PUR/[0-9]{2}-[0-9]{2}/[0-9]{3}$', 'purchase number, got ' || v_num;
  assert (select total from public.stock_docs where id = v_pur) = 10030, '500 x 17 + 18% GST = 10030';
  assert (select qty from public.product_stock where product_id = v_item) = 500, 'stock 500 after purchase';
  assert (select cost_price from public.product_costs where product_id = v_item) = 17, 'cost price from purchase';

  perform public.save_stock_doc(v_pur, '{"bill_no":"B-1"}',
    jsonb_build_array(jsonb_build_object('product_id', v_item, 'qty', 450, 'rate', 18, 'gst_rate', 18)), false);
  assert (select qty from public.product_stock where product_id = v_item) = 450, 'edit posts the difference';
  assert (select cost_price from public.product_costs where product_id = v_item) = 17, 'cost kept when not asked to update';
  assert (select last_purchase_price from public.product_costs where product_id = v_item) = 18, 'last bought rate updated';

  select id into v_proj from public.projects where client_name = 'Ramesh Verma' limit 1;
  v_sale := public.save_stock_doc(null, jsonb_build_object('kind', 'sale', 'project_id', v_proj),
    jsonb_build_array(jsonb_build_object('product_id', v_item, 'qty', 16)));
  assert (select qty from public.product_stock where product_id = v_item) = 434, 'sale takes stock out';
  assert (select customer_name = 'Ramesh Verma' from public.stock_docs where id = v_sale), 'customer copied from project';
  assert (select count(*) from public.stock_movements where doc_id = v_sale and project_id = v_proj and qty = -16) = 1, 'sale linked to project';
  begin
    perform public.save_stock_doc(null, '{"kind":"sale"}', jsonb_build_array(jsonb_build_object('product_id', v_item, 'qty', 1)));
    assert false, 'a sale needs a project or customer';
  exception when raise_exception then null;
  end;

  perform public.delete_stock_doc(v_sale);
  assert (select qty from public.product_stock where product_id = v_item) = 450, 'deleting a sale returns the stock';
  assert (select count(*) from public.stock_movements where product_id = v_item) = 4, 'ledger keeps purchase, change, sale and reversal';
  raise notice 'PASS inventory: SKU %, purchase %, edit difference, sale, delete reversal', v_sku, v_num;
end $$;

-- Purchases: cost price only from the newest bill, "last bought at" follows
-- edits and deletes, a date change moves the ledger entries.
do $$
declare v_item uuid; p1 uuid; p2 uuid;
begin
  insert into public.products (name, unit) values ('Test rail', 'nos') returning id into v_item;
  p1 := public.save_stock_doc(null, '{"kind":"purchase","doc_date":"2026-11-01"}', jsonb_build_array(jsonb_build_object('product_id', v_item, 'qty', 10, 'rate', 15)));
  p2 := public.save_stock_doc(null, '{"kind":"purchase","doc_date":"2026-11-20"}', jsonb_build_array(jsonb_build_object('product_id', v_item, 'qty', 10, 'rate', 17)));
  assert (select cost_price from public.product_costs where product_id = v_item) = 17, 'newest bill sets the cost';
  perform public.save_stock_doc(p1, '{"doc_date":"2026-11-01","bill_no":"FIX"}', jsonb_build_array(jsonb_build_object('product_id', v_item, 'qty', 10, 'rate', 15)), true);
  assert (select cost_price from public.product_costs where product_id = v_item) = 17, 'fixing an old bill keeps the cost';
  perform public.delete_stock_doc(p2);
  assert (select last_purchase_price from public.product_costs where product_id = v_item) = 15, 'last bought rate after delete';
  assert (select cost_price from public.product_costs where product_id = v_item) = 15, 'cost goes back with the deleted newest bill';
  assert (select qty from public.product_stock where product_id = v_item) = 10, 'stock after delete';
  perform public.save_stock_doc(p1, '{"doc_date":"2026-10-15"}', jsonb_build_array(jsonb_build_object('product_id', v_item, 'qty', 10, 'rate', 15)));
  assert (select sum(qty) from public.stock_movements where doc_id = p1 and (occurred_at at time zone 'Asia/Kolkata')::date = '2026-10-15') = 10, 'stock posted on the new date';
  assert (select sum(qty) from public.stock_movements where doc_id = p1 and (occurred_at at time zone 'Asia/Kolkata')::date = '2026-11-01') = 0, 'old date nets to zero';
  assert (select qty from public.product_stock where product_id = v_item) = 10, 'date change keeps stock';
  raise notice 'PASS purchases: newest bill sets cost, last bought rate, date change';
end $$;

-- Service: a plant gets its free-visit schedule; done visits survive an install date change.
do $$
declare v_site uuid; v_first uuid;
begin
  insert into public.service_sites (customer_name, phone, install_date, kwp)
  values ('Test Service Home', '98260 44444', '2026-01-31', 3) returning id into v_site;
  assert (select phone from public.service_sites where id = v_site) = '+919826044444', 'service phone normalised';
  assert (select count(*) from public.service_visits where site_id = v_site and kind = 'scheduled') = 10, '10 free visits made';
  assert (select due_date from public.service_visits where site_id = v_site and visit_no = 1) = '2026-07-31', 'first visit 6 months on';
  assert (select due_date from public.service_visits where site_id = v_site and visit_no = 2) = '2027-01-31', 'second visit 12 months on';
  select id into v_first from public.service_visits where site_id = v_site and visit_no = 1;
  update public.service_visits set status = 'done', technician = '  Test Tech ' where id = v_first;
  assert (select done_date = public.ist_today() and technician = 'Test Tech' from public.service_visits where id = v_first), 'done date filled, technician trimmed';
  update public.service_sites set install_date = '2026-03-01', free_visits = 4 where id = v_site;
  assert (select due_date from public.service_visits where id = v_first) = '2026-07-31', 'done visit keeps its date';
  assert (select due_date from public.service_visits where site_id = v_site and visit_no = 2) = '2027-03-01', 'pending visit moves';
  assert (select count(*) from public.service_visits where site_id = v_site and kind = 'scheduled') = 4, 'extra pending visits removed';
  insert into public.service_visits (site_id, kind, due_date, notes) values (v_site, 'complaint', '2026-12-01', 'Inverter error');
  begin
    insert into public.service_visits (site_id, kind, visit_no, due_date) values (v_site, 'complaint', 9, '2026-12-01');
    assert false, 'extra visits have no visit number';
  exception when check_violation then null;
  end;
  delete from public.service_sites where id = v_site;
  assert (select count(*) from public.service_visits where site_id = v_site) = 0, 'visits go with the plant';
  raise notice 'PASS service: schedule built, moved on date change, done visits kept';
end $$;

-- Supervisor (owner, no calls) adds a lead: it stays unassigned, then gets allotted to a caller.
do $$
declare v_id uuid; v_to uuid; n int;
begin
  insert into public.leads (name, phone) values ('Pool Lead', '9826033333') returning id, assigned_to into v_id, v_to;
  assert v_to is null, 'supervisor lead stays unassigned';
  n := public.distribute_leads(array[v_id]);
  assert n = 1, 'one lead distributed';
  select assigned_to into v_to from public.leads where id = v_id;
  assert v_to is not null and (select takes_calls from public.profiles where id = v_to), 'allotted to someone who takes calls';
  raise notice 'PASS allotment: supervisor leads go to the pool, distribute assigns callers';
end $$;

-- Sales Two now owns the lead and got a notification.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
do $$
begin
  assert (select count(*) from public.leads where phone = '+919826011111') = 1, 'reassigned lead visible to new owner';
  -- (the pool lead may also land here on a tie, so look for this lead's notification only)
  assert (select count(*) from public.notifications where kind = 'lead' and title like '%Ramesh Verma%') = 1, 'assignment notification';
  assert (select count(*) from public.stock_docs where kind = 'purchase') = 0, 'purchase rates hidden from sales';
  assert (select count(*) from public.service_sites) = 0, 'service plants hidden from sales';
  begin
    insert into public.service_sites (customer_name, install_date) values ('Not allowed', '2026-01-01');
    assert false, 'sales must not add service plants';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS reassignment: new owner sees lead and got notified; purchases and service hidden';
end $$;

-- anon gets nothing
reset role;
set local role anon;
do $$
begin
  begin
    perform 1 from public.leads limit 1;
    assert false, 'anon must not read leads';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS anon: no access';
end $$;

reset role;
rollback;
