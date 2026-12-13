-- =====================================================================
-- Genius OS · 1900 · Service: installed plants and their service visits
--
-- Replaces the separate "Genius Solar CMS" service tracker (Firebase).
-- service_sites  : one row per installed plant we look after (a family can
--                  have two plants on one phone number, so phone is not unique).
-- service_visits : scheduled free visits (every N months from the install
--                  date, N visits) plus extra visits (AMC, complaint, other).
-- The schedule is built by the database when a plant is added, and moved
-- when its install date or plan changes; done and skipped visits are kept.
-- legacy_id holds the id from the old tracker so its import can run twice.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------
insert into public.permissions (key, module, label, description, sort) values
  ('service.view',   'Service', 'See service',    'See installed plants, their service schedule and visit history.', 75),
  ('service.manage', 'Service', 'Manage service', 'Add and edit plants, mark visits done or skipped, add extra visits.', 76)
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission)
select r.id, x.perm
  from public.roles r
  cross join lateral unnest(case r.name
    when 'Manager'    then array['service.view', 'service.manage']
    when 'Operations' then array['service.view', 'service.manage']
    when 'Accounts'   then array['service.view']
    else array[]::text[] end) as x(perm)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Plants under service
-- ---------------------------------------------------------------------
create table public.service_sites (
  id                      uuid primary key default gen_random_uuid(),
  project_id              uuid references public.projects (id) on delete set null,
  customer_name           text not null check (btrim(customer_name) <> ''),
  phone                   text,
  address                 text,
  city                    text default 'Indore',
  install_date            date not null,
  kwp                     numeric(10, 3) check (kwp is null or kwp >= 0),
  panel_count             int check (panel_count is null or panel_count >= 0),
  panel_brand             text,
  inverter_brand          text,
  panel_warranty_years    int check (panel_warranty_years is null or panel_warranty_years between 0 and 50),
  inverter_warranty_years int check (inverter_warranty_years is null or inverter_warranty_years between 0 and 50),
  visit_every_months      int not null default 6 check (visit_every_months between 1 and 24),
  free_visits             int not null default 10 check (free_visits between 0 and 60),
  amc_enabled             boolean not null default false,
  amc_start               date,
  amc_end                 date,
  amc_frequency           text,
  amc_amount              numeric(14, 2) check (amc_amount is null or amc_amount >= 0),
  notes                   text,
  active                  boolean not null default true,
  legacy_id               text unique,
  created_by              uuid references public.profiles (id) on delete set null default auth.uid(),
  search                  text generated always as (
                            lower(customer_name || ' ' || coalesce(phone, '') || ' ' || coalesce(address, '') || ' ' ||
                                  coalesce(city, '') || ' ' || coalesce(panel_brand, '') || ' ' || coalesce(inverter_brand, ''))) stored,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  check (amc_end is null or amc_start is null or amc_end >= amc_start)
);
create index service_sites_project_idx on public.service_sites (project_id) where project_id is not null;
create index service_sites_phone_idx   on public.service_sites (phone);
create index service_sites_search_idx  on public.service_sites using gin (search extensions.gin_trgm_ops);

create table public.service_visits (
  id          uuid primary key default gen_random_uuid(),
  site_id     uuid not null references public.service_sites (id) on delete cascade,
  kind        text not null default 'scheduled' check (kind in ('scheduled', 'amc', 'complaint', 'other')),
  visit_no    int check (visit_no is null or visit_no >= 1),
  due_date    date not null,
  status      text not null default 'pending' check (status in ('pending', 'done', 'skipped')),
  done_date   date,
  technician  text,
  notes       text,
  charge      numeric(14, 2) not null default 0 check (charge >= 0),
  legacy_id   text unique,
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (status <> 'done' or done_date is not null),
  check ((kind = 'scheduled') = (visit_no is not null))
);
create unique index service_visits_no_idx on public.service_visits (site_id, visit_no) where visit_no is not null;
create index service_visits_due_idx on public.service_visits (due_date) where status = 'pending';
create index service_visits_site_idx on public.service_visits (site_id, due_date);

-- ---------------------------------------------------------------------
-- Triggers: tidy fields, keep the schedule right, audit
-- ---------------------------------------------------------------------
create or replace function public.tg_service_sites_before()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.customer_name := btrim(new.customer_name);
  new.phone := public.normalize_phone(new.phone);
  if not new.amc_enabled then
    new.amc_start := null; new.amc_end := null; new.amc_frequency := null; new.amc_amount := null;
  end if;
  return new;
end $$;
create trigger service_sites_before before insert or update on public.service_sites
  for each row execute function public.tg_service_sites_before();
create trigger service_sites_updated before update on public.service_sites
  for each row execute function public.tg_set_updated_at();

-- Build or move the free-visit schedule of one plant. Done and skipped
-- visits stay as they are; pending ones move to the new dates; pending
-- ones beyond the new number of visits are removed.
create or replace function public.service_rebuild_schedule(p_site uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s public.service_sites%rowtype;
  i int;
  v_due date;
begin
  select * into s from public.service_sites where id = p_site;
  if not found then return; end if;
  delete from public.service_visits
   where site_id = p_site and kind = 'scheduled' and status = 'pending' and visit_no > s.free_visits;
  for i in 1 .. s.free_visits loop
    v_due := (s.install_date + make_interval(months => i * s.visit_every_months))::date;
    insert into public.service_visits (site_id, kind, visit_no, due_date)
    values (p_site, 'scheduled', i, v_due)
    on conflict (site_id, visit_no) where visit_no is not null
    do update set due_date = excluded.due_date
      where public.service_visits.status = 'pending' and public.service_visits.due_date is distinct from excluded.due_date;
  end loop;
end $$;
revoke all on function public.service_rebuild_schedule(uuid) from public, anon, authenticated;

create or replace function public.tg_service_sites_after()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT'
     or new.install_date is distinct from old.install_date
     or new.visit_every_months is distinct from old.visit_every_months
     or new.free_visits is distinct from old.free_visits then
    perform public.service_rebuild_schedule(new.id);
  end if;
  return null;
end $$;
create trigger service_sites_after after insert or update on public.service_sites
  for each row execute function public.tg_service_sites_after();

create or replace function public.tg_service_visits_before()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'done' and new.done_date is null then new.done_date := public.ist_today(); end if;
  if new.status = 'pending' then new.done_date := null; end if;
  new.technician := nullif(btrim(coalesce(new.technician, '')), '');
  new.notes := nullif(btrim(coalesce(new.notes, '')), '');
  return new;
end $$;
create trigger service_visits_before before insert or update on public.service_visits
  for each row execute function public.tg_service_visits_before();
create trigger service_visits_updated before update on public.service_visits
  for each row execute function public.tg_set_updated_at();

create trigger service_sites_audit after insert or update or delete on public.service_sites
  for each row execute function public.tg_audit();
create trigger service_visits_audit after insert or update or delete on public.service_visits
  for each row execute function public.tg_audit();

-- ---------------------------------------------------------------------
-- Lists used by the service screens (technicians, brands, default plan).
-- Readable by everyone signed in (app_settings: read); editable by people
-- who manage service, not only by settings admins.
-- ---------------------------------------------------------------------
insert into public.app_settings (key, value) values
  ('service', jsonb_build_object(
    'technicians', jsonb_build_array(),
    'panelBrands', jsonb_build_array('Adani Solar', 'Waaree Energies', 'Premier Energies', 'Tata Power Solar', 'Vikram Solar', 'Rayzon Solar', 'Loom Solar'),
    'inverterBrands', jsonb_build_array('Havells', 'Polycab', 'Growatt', 'Sungrow', 'Luminous', 'Waaree'),
    'visitEveryMonths', 6,
    'freeVisits', 10))
on conflict (key) do nothing;

create policy "app_settings: service lists" on public.app_settings
  for all to authenticated
  using (key = 'service' and (select public.has_perm('service.manage')))
  with check (key = 'service' and (select public.has_perm('service.manage')));

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.service_sites  enable row level security;
alter table public.service_visits enable row level security;

create policy "service_sites: read" on public.service_sites for select to authenticated
  using ((select public.has_perm('service.view')) or (select public.has_perm('service.manage')));
create policy "service_sites: create" on public.service_sites for insert to authenticated
  with check ((select public.has_perm('service.manage')));
create policy "service_sites: update" on public.service_sites for update to authenticated
  using ((select public.has_perm('service.manage'))) with check ((select public.has_perm('service.manage')));
create policy "service_sites: delete" on public.service_sites for delete to authenticated
  using ((select public.has_perm('service.manage')));

create policy "service_visits: read" on public.service_visits for select to authenticated
  using ((select public.has_perm('service.view')) or (select public.has_perm('service.manage')));
create policy "service_visits: create" on public.service_visits for insert to authenticated
  with check ((select public.has_perm('service.manage')));
create policy "service_visits: update" on public.service_visits for update to authenticated
  using ((select public.has_perm('service.manage'))) with check ((select public.has_perm('service.manage')));
create policy "service_visits: delete" on public.service_visits for delete to authenticated
  using ((select public.has_perm('service.manage')));

grant select, insert, update, delete on public.service_sites, public.service_visits to authenticated;

commit;
