-- =====================================================================
-- Genius OS · 0500 · Projects (after the sale) and money
-- Project stages follow the PM Surya Ghar / DISCOM journey. Payments
-- received, expenses, documents. Links tasks, stock and serials to projects.
-- =====================================================================

begin;

create table public.project_stages (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique,
  name       text not null,
  color      text not null default 'slate',
  sort       int not null default 100,
  is_final   boolean not null default false,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.projects (
  id                    uuid primary key default gen_random_uuid(),
  code                  text unique,
  name                  text not null,
  lead_id               uuid references public.leads (id) on delete set null,
  quote_id              uuid references public.quotes (id) on delete set null,
  client_name           text not null,
  client_phone          text,
  address               text,
  city                  text,
  kwp                   numeric(10, 3),
  contract_value        numeric(14, 2) not null default 0,
  stage_id              uuid references public.project_stages (id),
  status                text not null default 'active' check (status in ('active', 'on_hold', 'completed', 'cancelled')),
  manager_id            uuid references public.profiles (id) on delete set null default auth.uid(),
  start_date            date not null default public.ist_today(),
  target_date           date,
  completed_at          timestamptz,
  pmsg_application_no   text,
  discom_application_no text,
  net_meter_no          text,
  subsidy_amount        numeric(14, 2),
  subsidy_status        text not null default 'pending'
                          check (subsidy_status in ('not_applicable', 'pending', 'applied', 'received')),
  subsidy_received_on   date,
  notes                 text,
  custom                jsonb not null default '{}'::jsonb,
  created_by            uuid references public.profiles (id) on delete set null default auth.uid(),
  search                text generated always as (
                          lower(coalesce(code, '') || ' ' || name || ' ' || client_name || ' ' || coalesce(client_phone, '') || ' ' ||
                                coalesce(city, '') || ' ' || coalesce(pmsg_application_no, '') || ' ' || coalesce(discom_application_no, ''))) stored,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index projects_stage_idx   on public.projects (stage_id) where status = 'active';
create index projects_lead_idx    on public.projects (lead_id);
create index projects_search_idx  on public.projects using gin (search extensions.gin_trgm_ops);

-- Link earlier tables to projects.
alter table public.tasks           add constraint tasks_project_fk foreign key (project_id) references public.projects (id) on delete cascade;
alter table public.stock_movements add constraint stock_movements_project_fk foreign key (project_id) references public.projects (id) on delete set null;
alter table public.serial_numbers  add constraint serial_numbers_project_fk foreign key (project_id) references public.projects (id) on delete set null;
create index tasks_project_idx on public.tasks (project_id, status, due_at) where project_id is not null;

alter table public.activities add column project_id uuid references public.projects (id) on delete cascade;
create index activities_project_idx on public.activities (project_id, occurred_at desc) where project_id is not null;

create or replace function public.tg_projects_before()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_final boolean;
begin
  if tg_op = 'INSERT' then
    if new.code is null or btrim(new.code) = '' then
      new.code := public.next_doc_number('project');
    end if;
    if new.stage_id is null then
      select id into new.stage_id from public.project_stages where active order by sort limit 1;
    end if;
  end if;
  select is_final into v_final from public.project_stages where id = new.stage_id;
  if coalesce(v_final, false) and new.status = 'active' then
    new.status := 'completed';
  end if;
  if new.status = 'completed' and new.completed_at is null then new.completed_at := now(); end if;
  if new.status <> 'completed' then new.completed_at := null; end if;
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return new;
end $$;
create trigger projects_before before insert or update on public.projects
  for each row execute function public.tg_projects_before();

create or replace function public.tg_projects_after()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_from text;
  v_to   text;
begin
  if tg_op = 'INSERT' then
    insert into public.activities (project_id, lead_id, type, body, actor_id, meta)
    values (new.id, new.lead_id, 'system', 'Project ' || new.code || ' started', coalesce(auth.uid(), new.created_by),
            jsonb_build_object('event', 'project_created', 'project_id', new.id));
    return null;
  end if;
  if new.stage_id is distinct from old.stage_id then
    select name into v_from from public.project_stages where id = old.stage_id;
    select name into v_to from public.project_stages where id = new.stage_id;
    insert into public.activities (project_id, type, body, actor_id, meta)
    values (new.id, 'stage_change', coalesce(v_from, '—') || ' → ' || coalesce(v_to, '—'), auth.uid(),
            jsonb_build_object('from', old.stage_id, 'to', new.stage_id));
  end if;
  return null;
end $$;
create trigger projects_after after insert or update on public.projects
  for each row execute function public.tg_projects_after();
create trigger projects_audit after insert or update or delete on public.projects
  for each row execute function public.tg_audit();

-- ---------------------------------------------------------------------
-- Payments received (recorded by anyone allowed, verified by accounts)
-- ---------------------------------------------------------------------
create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid references public.projects (id) on delete set null,
  lead_id     uuid references public.leads (id) on delete set null,
  quote_id    uuid references public.quotes (id) on delete set null,
  amount      numeric(14, 2) not null check (amount > 0),
  mode        text not null default 'upi'
                check (mode in ('upi', 'neft', 'rtgs', 'imps', 'cash', 'cheque', 'card', 'loan', 'subsidy', 'other')),
  reference   text,
  received_on date not null default public.ist_today(),
  milestone   text,
  notes       text,
  received_by uuid references public.profiles (id) on delete set null default auth.uid(),
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  created_at  timestamptz not null default now()
);
create index payments_project_idx on public.payments (project_id);
create index payments_date_idx on public.payments (received_on desc);
create trigger payments_audit after insert or update or delete on public.payments
  for each row execute function public.tg_audit();

create or replace function public.tg_payments_after()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.activities (lead_id, project_id, type, body, actor_id, meta)
  values (coalesce(new.lead_id, (select lead_id from public.projects where id = new.project_id)), new.project_id, 'payment',
          'Payment received: ₹' || to_char(new.amount, 'FM99,99,99,99,990'), auth.uid(),
          jsonb_build_object('payment_id', new.id, 'amount', new.amount, 'mode', new.mode));
  return null;
end $$;
create trigger payments_after after insert on public.payments
  for each row execute function public.tg_payments_after();

create or replace function public.tg_payments_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if (new.verified_by is distinct from old.verified_by or new.verified_at is distinct from old.verified_at)
     and not public.has_perm('accounts.manage') then
    raise exception 'Only accounts can verify payments.' using errcode = '42501';
  end if;
  if new.verified_by is not null and new.verified_at is null then new.verified_at := now(); end if;
  return new;
end $$;
create trigger payments_guard before update on public.payments
  for each row execute function public.tg_payments_guard();

-- ---------------------------------------------------------------------
-- Expenses (claims by anyone, approved by accounts)
-- ---------------------------------------------------------------------
create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid references public.projects (id) on delete set null,
  category     text not null default 'other'
                 check (category in ('material', 'labour', 'transport', 'travel', 'food', 'fuel', 'office', 'marketing',
                                     'salary', 'rent', 'utilities', 'fees', 'tools', 'other')),
  description  text not null,
  amount       numeric(14, 2) not null check (amount > 0),
  paid_on      date not null default public.ist_today(),
  mode         text,
  vendor       text,
  receipt_path text,
  paid_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  approved_by  uuid references public.profiles (id) on delete set null,
  approved_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index expenses_date_idx on public.expenses (paid_on desc);
create index expenses_project_idx on public.expenses (project_id) where project_id is not null;
create trigger expenses_updated before update on public.expenses
  for each row execute function public.tg_set_updated_at();
create trigger expenses_audit after insert or update or delete on public.expenses
  for each row execute function public.tg_audit();

create or replace function public.tg_expenses_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'pending' and not public.has_perm('accounts.manage') then
      new.status := 'pending';
    end if;
    if new.status <> 'pending' then
      new.approved_by := auth.uid();
      new.approved_at := now();
    end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if not public.has_perm('accounts.manage') then
      raise exception 'Only accounts can approve or reject expenses.' using errcode = '42501';
    end if;
    new.approved_by := auth.uid();
    new.approved_at := now();
  end if;
  return new;
end $$;
create trigger expenses_guard before insert or update on public.expenses
  for each row execute function public.tg_expenses_guard();

-- ---------------------------------------------------------------------
-- Documents (files in storage bucket "files", one row each)
-- ---------------------------------------------------------------------
create table public.documents (
  id          uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('lead', 'project', 'quote', 'employee', 'supplier', 'company')),
  entity_id   uuid,
  kind        text not null default 'other',
  name        text not null,
  path        text not null unique,
  size_bytes  bigint,
  mime        text,
  uploaded_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create index documents_entity_idx on public.documents (entity_type, entity_id, created_at desc);

-- ---------------------------------------------------------------------
-- RPC: quote accepted -> lead won -> project created, in one step.
-- ---------------------------------------------------------------------
create or replace function public.convert_quote_to_project(p_quote_id uuid, p_mark_won boolean default true)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_q    public.quotes%rowtype;
  v_won  uuid;
  v_id   uuid;
  v_sub  numeric;
begin
  select * into v_q from public.quotes where id = p_quote_id;
  if not found then raise exception 'Quote not found or not visible to you.'; end if;
  select id into v_id from public.projects where quote_id = p_quote_id;
  if v_id is not null then return v_id; end if;

  v_sub := case when coalesce((v_q.data #>> '{pricing,subsidy,enabled}')::boolean, false)
                 and (v_q.data #>> '{pricing,subsidy,amount}') ~ '^[0-9]+(\.[0-9]+)?$'
                then (v_q.data #>> '{pricing,subsidy,amount}')::numeric end;

  insert into public.projects (name, lead_id, quote_id, client_name, client_phone, address, city, kwp, contract_value,
                               subsidy_amount, subsidy_status)
  values (coalesce(nullif(v_q.client_name, ''), 'Client') || ' · ' || coalesce(trim_scale(round(v_q.kwp, 2))::text, '?') || ' kWp',
          v_q.lead_id, v_q.id, coalesce(nullif(v_q.client_name, ''), 'Client'), v_q.client_phone,
          v_q.data #>> '{client,address}', v_q.city, v_q.kwp, coalesce(v_q.total, 0),
          v_sub, case when v_sub is null then 'not_applicable' else 'pending' end)
  returning id into v_id;

  update public.quotes set status = 'accepted' where id = p_quote_id and status <> 'accepted';

  if p_mark_won and v_q.lead_id is not null then
    select id into v_won from public.pipeline_stages where kind = 'won' and active order by sort limit 1;
    if v_won is not null then
      update public.leads set stage_id = v_won where id = v_q.lead_id and status <> 'won';
    end if;
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.project_stages enable row level security;
alter table public.projects       enable row level security;
alter table public.payments       enable row level security;
alter table public.expenses       enable row level security;
alter table public.documents      enable row level security;

create policy "project_stages: read" on public.project_stages for select to authenticated using ((select public.is_active()));
create policy "project_stages: manage" on public.project_stages for all to authenticated
  using ((select public.has_perm('settings.manage'))) with check ((select public.has_perm('settings.manage')));

create policy "projects: read" on public.projects for select to authenticated
  using ((select public.has_perm('projects.view')) or manager_id = (select auth.uid()));
create policy "projects: create" on public.projects for insert to authenticated
  with check ((select public.has_perm('projects.create')) or (select public.has_perm('projects.manage')));
create policy "projects: update" on public.projects for update to authenticated
  using ((select public.has_perm('projects.manage')) or manager_id = (select auth.uid()))
  with check ((select public.is_active()));
create policy "projects: delete" on public.projects for delete to authenticated
  using ((select public.has_perm('projects.manage')) and (select public.is_owner()));

-- activities: re-create read policy so project timelines are visible too
drop policy "activities: read" on public.activities;
create policy "activities: read" on public.activities for select to authenticated
  using ((select public.is_active()) and (
    actor_id = (select auth.uid())
    or (select public.has_perm('leads.view_all'))
    or (lead_id is not null and exists (select 1 from public.leads l where l.id = lead_id))
    or (project_id is not null and exists (select 1 from public.projects p where p.id = project_id))));
drop policy "activities: create" on public.activities;
create policy "activities: create" on public.activities for insert to authenticated
  with check ((select public.is_active()) and actor_id = (select auth.uid())
              and (lead_id is null or exists (select 1 from public.leads l where l.id = lead_id))
              and (project_id is null or exists (select 1 from public.projects p where p.id = project_id)));

create policy "payments: read" on public.payments for select to authenticated
  using ((select public.has_perm('accounts.view')) or received_by = (select auth.uid()));
create policy "payments: record" on public.payments for insert to authenticated
  with check ((select public.has_perm('payments.record')) or (select public.has_perm('accounts.manage')));
create policy "payments: edit" on public.payments for update to authenticated
  using ((select public.has_perm('accounts.manage')) or (received_by = (select auth.uid()) and verified_at is null))
  with check ((select public.is_active()));
create policy "payments: delete" on public.payments for delete to authenticated
  using ((select public.has_perm('accounts.manage')));

create policy "expenses: read" on public.expenses for select to authenticated
  using ((select public.has_perm('accounts.view')) or paid_by = (select auth.uid()));
create policy "expenses: claim" on public.expenses for insert to authenticated
  with check ((select public.is_active()) and (paid_by = (select auth.uid()) or (select public.has_perm('accounts.manage'))));
create policy "expenses: edit" on public.expenses for update to authenticated
  using ((select public.has_perm('accounts.manage')) or (paid_by = (select auth.uid()) and status = 'pending'))
  with check ((select public.is_active()));
create policy "expenses: delete" on public.expenses for delete to authenticated
  using ((select public.has_perm('accounts.manage')) or (paid_by = (select auth.uid()) and status = 'pending'));

create policy "documents: read" on public.documents for select to authenticated
  using ((select public.is_active()) and (entity_type <> 'employee' or entity_id = (select auth.uid()) or (select public.has_perm('team.manage'))));
create policy "documents: add" on public.documents for insert to authenticated
  with check ((select public.is_active()) and (entity_type <> 'employee' or entity_id = (select auth.uid()) or (select public.has_perm('team.manage'))));
create policy "documents: delete" on public.documents for delete to authenticated
  using (uploaded_by = (select auth.uid()) or (select public.has_perm('settings.manage')));

commit;
