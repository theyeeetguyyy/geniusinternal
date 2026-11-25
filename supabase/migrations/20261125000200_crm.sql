-- =====================================================================
-- Genius OS · 0200 · CRM
-- Leads, pipeline, call outcomes, activities (calls, notes, WhatsApp,
-- visits), follow-up tasks, daily reports, attendance.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Configurable lists
-- ---------------------------------------------------------------------
create table public.pipeline_stages (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique,
  name        text not null,
  kind        text not null default 'open' check (kind in ('open', 'won', 'lost')),
  color       text not null default 'slate',
  probability int  not null default 0 check (probability between 0 and 100),
  sort        int  not null default 100,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.lead_sources (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  sort       int not null default 100,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.call_outcomes (
  key       text primary key,
  label     text not null,
  connected boolean not null default false, -- the person picked up
  positive  boolean not null default false, -- moved the deal forward
  color     text not null default 'slate',
  sort      int not null default 100,
  active    boolean not null default true
);

create table public.lost_reasons (
  id     uuid primary key default gen_random_uuid(),
  label  text not null unique,
  sort   int not null default 100,
  active boolean not null default true
);

-- ---------------------------------------------------------------------
-- Leads
-- ---------------------------------------------------------------------
create table public.leads (
  id                 uuid primary key default gen_random_uuid(),
  ref                bigint generated always as identity unique,
  name               text not null check (length(trim(name)) > 0),
  phone              text not null check (phone ~ '^\+?[0-9]{8,15}$'),
  alt_phone          text,
  email              text,
  address            text,
  area               text,
  city               text not null default 'Indore',
  pincode            text,
  latitude           double precision,
  longitude          double precision,
  segment            text not null default 'residential'
                       check (segment in ('residential', 'society', 'commercial', 'industrial', 'institutional')),
  source_id          uuid references public.lead_sources (id) on delete set null,
  campaign           text,
  referred_by        text,
  stage_id           uuid not null references public.pipeline_stages (id),
  status             text not null default 'open' check (status in ('open', 'won', 'lost')),
  temperature        text check (temperature in ('hot', 'warm', 'cold')),
  monthly_bill       numeric(12, 2),
  monthly_units      numeric(12, 2),
  sanctioned_load_kw numeric(8, 2),
  phase              text check (phase in ('single', 'three')),
  discom             text,
  consumer_no        text,
  roof_type          text,
  roof_area_sqft     numeric(10, 2),
  floors             int,
  required_kw        numeric(8, 2),
  expected_value     numeric(14, 2),
  expected_close     date,
  assigned_to        uuid references public.profiles (id) on delete set null,
  created_by         uuid references public.profiles (id) on delete set null default auth.uid(),
  next_follow_up_at  timestamptz,
  last_activity_at   timestamptz,
  last_call_outcome  text references public.call_outcomes (key) on update cascade on delete set null,
  call_count         int not null default 0,
  lost_reason        text,
  won_at             timestamptz,
  lost_at            timestamptz,
  tags               text[] not null default '{}',
  notes              text,
  custom             jsonb not null default '{}'::jsonb,
  search             text generated always as (
                       lower(name || ' ' || phone || ' ' || coalesce(alt_phone, '') || ' ' || coalesce(area, '') || ' ' ||
                             coalesce(city, '') || ' ' || coalesce(consumer_no, '') || ' ' || coalesce(email, ''))) stored,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- One lead per phone number: adding a known number opens the existing lead.
create unique index leads_phone_key on public.leads (phone);
create index leads_assigned_idx  on public.leads (assigned_to, status, next_follow_up_at);
create index leads_stage_idx     on public.leads (stage_id);
create index leads_created_idx   on public.leads (created_at desc);
create index leads_followup_idx  on public.leads (next_follow_up_at) where status = 'open';
create index leads_search_idx    on public.leads using gin (search extensions.gin_trgm_ops);
create index leads_tags_idx      on public.leads using gin (tags);

-- Normalise Indian mobile numbers to +91XXXXXXXXXX before insert/update.
create or replace function public.normalize_phone(p text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p is null or btrim(p) = '' then null
    when regexp_replace(p, '\D', '', 'g') ~ '^[6-9][0-9]{9}$' then '+91' || regexp_replace(p, '\D', '', 'g')
    when regexp_replace(p, '\D', '', 'g') ~ '^0[6-9][0-9]{9}$' then '+91' || substr(regexp_replace(p, '\D', '', 'g'), 2)
    when regexp_replace(p, '\D', '', 'g') ~ '^91[6-9][0-9]{9}$' then '+' || regexp_replace(p, '\D', '', 'g')
    else '+' || regexp_replace(p, '\D', '', 'g')
  end
$$;

create or replace function public.tg_leads_before()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_kind text;
begin
  new.phone := public.normalize_phone(new.phone);
  new.alt_phone := public.normalize_phone(new.alt_phone);
  new.name := btrim(new.name);

  if tg_op = 'INSERT' then
    if new.stage_id is null then
      select id into new.stage_id from public.pipeline_stages where active order by sort limit 1;
    end if;
    if new.assigned_to is null then
      new.assigned_to := auth.uid();
    end if;
  end if;

  -- Assigning to someone else needs the permission (service role / SQL is trusted).
  if auth.uid() is not null and not public.has_perm('leads.assign') then
    if tg_op = 'INSERT' then
      if new.assigned_to is distinct from auth.uid() then
        raise exception 'You need the "Assign leads" permission to add leads for someone else.' using errcode = '42501';
      end if;
    elsif new.assigned_to is distinct from old.assigned_to then
      raise exception 'You need the "Assign leads" permission to change the owner.' using errcode = '42501';
    end if;
  end if;

  select kind into v_kind from public.pipeline_stages where id = new.stage_id;
  new.status := coalesce(v_kind, 'open');
  if new.status = 'won' then
    if tg_op = 'INSERT' then new.won_at := now();
    elsif old.status <> 'won' then new.won_at := now(); end if;
    new.lost_at := null;
    new.lost_reason := null;
  elsif new.status = 'lost' then
    if tg_op = 'INSERT' then new.lost_at := now();
    elsif old.status <> 'lost' then new.lost_at := now(); end if;
    new.won_at := null;
  else
    new.won_at := null;
    new.lost_at := null;
    new.lost_reason := null;
  end if;

  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return new;
end $$;
create trigger leads_before before insert or update on public.leads
  for each row execute function public.tg_leads_before();

-- ---------------------------------------------------------------------
-- Activities: one timeline for everything that happens with a lead.
-- ---------------------------------------------------------------------
create table public.activities (
  id           uuid primary key default gen_random_uuid(),
  lead_id      uuid references public.leads (id) on delete cascade,
  type         text not null check (type in ('call', 'note', 'whatsapp', 'email', 'meeting', 'site_visit',
                                              'stage_change', 'assignment', 'quote', 'payment', 'task', 'system')),
  direction    text check (direction in ('outbound', 'inbound')),
  outcome      text references public.call_outcomes (key) on update cascade on delete set null,
  duration_sec int check (duration_sec is null or duration_sec >= 0),
  body         text,
  meta         jsonb not null default '{}'::jsonb,
  actor_id     uuid references public.profiles (id) on delete set null default auth.uid(),
  occurred_at  timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create index activities_lead_idx  on public.activities (lead_id, occurred_at desc);
create index activities_actor_idx on public.activities (actor_id, occurred_at desc);
create index activities_type_idx  on public.activities (type, occurred_at desc);

-- Keep the lead's quick-look fields in step with its timeline.
create or replace function public.tg_activities_after()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.lead_id is null then return new; end if;
  update public.leads l
     set last_activity_at = greatest(coalesce(l.last_activity_at, new.occurred_at), new.occurred_at),
         call_count = l.call_count + case when new.type = 'call' then 1 else 0 end,
         last_call_outcome = case when new.type = 'call' and new.outcome is not null then new.outcome else l.last_call_outcome end
   where l.id = new.lead_id;
  return new;
end $$;
create trigger activities_after after insert on public.activities
  for each row execute function public.tg_activities_after();

-- Stage changes and reassignment are written to the timeline automatically.
create or replace function public.tg_leads_after()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_from text;
  v_to   text;
begin
  if tg_op = 'INSERT' then
    insert into public.activities (lead_id, type, body, actor_id, meta)
    values (new.id, 'system', 'Lead created', coalesce(auth.uid(), new.created_by), jsonb_build_object('event', 'created'));
    if new.assigned_to is not null and new.assigned_to is distinct from auth.uid() then
      perform public.notify(new.assigned_to, 'lead', 'New lead assigned: ' || new.name, new.phone, '/leads/' || new.id);
    end if;
    return new;
  end if;

  if new.stage_id is distinct from old.stage_id then
    select name into v_from from public.pipeline_stages where id = old.stage_id;
    select name into v_to from public.pipeline_stages where id = new.stage_id;
    insert into public.activities (lead_id, type, body, actor_id, meta)
    values (new.id, 'stage_change', v_from || ' → ' || v_to, auth.uid(),
            jsonb_build_object('from', old.stage_id, 'to', new.stage_id, 'lost_reason', new.lost_reason));
  end if;

  if new.assigned_to is distinct from old.assigned_to then
    insert into public.activities (lead_id, type, body, actor_id, meta)
    values (new.id, 'assignment', 'Lead reassigned', auth.uid(),
            jsonb_build_object('from', old.assigned_to, 'to', new.assigned_to));
    if new.assigned_to is not null and new.assigned_to is distinct from auth.uid() then
      perform public.notify(new.assigned_to, 'lead', 'Lead assigned to you: ' || new.name, new.phone, '/leads/' || new.id);
    end if;
  end if;
  return new;
end $$;
create trigger leads_after after insert or update on public.leads
  for each row execute function public.tg_leads_after();

create trigger leads_audit after insert or update or delete on public.leads
  for each row execute function public.tg_audit('last_activity_at', 'call_count', 'last_call_outcome', 'next_follow_up_at');

-- ---------------------------------------------------------------------
-- Tasks / follow-ups
-- ---------------------------------------------------------------------
create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  lead_id      uuid references public.leads (id) on delete cascade,
  project_id   uuid, -- FK added in 0500 (projects)
  title        text not null,
  type         text not null default 'call'
                 check (type in ('call', 'whatsapp', 'visit', 'meeting', 'document', 'payment', 'other')),
  priority     text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  due_at       timestamptz not null,
  assigned_to  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  status       text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  done_at      timestamptz,
  outcome_note text,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index tasks_assignee_idx on public.tasks (assigned_to, status, due_at);
create index tasks_lead_idx     on public.tasks (lead_id, status, due_at);
create trigger tasks_updated before update on public.tasks
  for each row execute function public.tg_set_updated_at();

create or replace function public.tg_tasks_before()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and new.assigned_to is distinct from auth.uid() and not public.has_perm('tasks.assign') then
    if tg_op = 'INSERT' then
      raise exception 'You need the "Assign tasks" permission to give tasks to others.' using errcode = '42501';
    elsif new.assigned_to is distinct from old.assigned_to then
      raise exception 'You need the "Assign tasks" permission to give tasks to others.' using errcode = '42501';
    end if;
  end if;
  if new.status = 'done' then
    if tg_op = 'INSERT' then new.done_at := coalesce(new.done_at, now());
    elsif old.status <> 'done' then new.done_at := now(); end if;
  else
    new.done_at := null;
  end if;
  return new;
end $$;
create trigger tasks_before before insert or update on public.tasks
  for each row execute function public.tg_tasks_before();

-- lead.next_follow_up_at = earliest open task on that lead.
create or replace function public.tg_tasks_after()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_leads uuid[] := '{}';
  v_lead  uuid;
begin
  if tg_op in ('UPDATE', 'DELETE') then v_leads := v_leads || old.lead_id; end if;
  if tg_op in ('INSERT', 'UPDATE') then v_leads := v_leads || new.lead_id; end if;
  foreach v_lead in array v_leads loop
    if v_lead is not null then
      update public.leads l
         set next_follow_up_at = (select min(t.due_at) from public.tasks t where t.lead_id = v_lead and t.status = 'open')
       where l.id = v_lead;
    end if;
  end loop;
  if tg_op = 'INSERT' then
    if auth.uid() is not null and new.assigned_to is distinct from auth.uid() then
      perform public.notify(new.assigned_to, 'task', 'New task: ' || new.title, null,
                            case when new.lead_id is not null then '/leads/' || new.lead_id else '/tasks' end);
    end if;
  end if;
  return null;
end $$;
create trigger tasks_after after insert or update or delete on public.tasks
  for each row execute function public.tg_tasks_after();

-- ---------------------------------------------------------------------
-- Daily reports (auto stats + employee's own words + manager review)
-- ---------------------------------------------------------------------
create table public.daily_reports (
  id            uuid primary key default gen_random_uuid(),
  employee_id   uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  report_date   date not null default public.ist_today(),
  summary       text,
  wins          text,
  blockers      text,
  plan_tomorrow text,
  mood          smallint check (mood between 1 and 5),
  stats         jsonb not null default '{}'::jsonb,
  submitted_at  timestamptz,
  reviewed_by   uuid references public.profiles (id) on delete set null,
  reviewed_at   timestamptz,
  review_note   text,
  rating        smallint check (rating between 1 and 5),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (employee_id, report_date)
);
create index daily_reports_date_idx on public.daily_reports (report_date desc);
create trigger daily_reports_updated before update on public.daily_reports
  for each row execute function public.tg_set_updated_at();

create or replace function public.tg_daily_reports_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_newly_submitted boolean := false;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if not public.has_perm('reports.view_team')
       and (new.reviewed_by is not null or new.rating is not null or new.review_note is not null or new.reviewed_at is not null) then
      raise exception 'Only managers can review reports.' using errcode = '42501';
    end if;
    v_newly_submitted := new.submitted_at is not null;
  else
    if not public.has_perm('reports.view_team')
       and (new.reviewed_by is distinct from old.reviewed_by or new.review_note is distinct from old.review_note
            or new.rating is distinct from old.rating or new.reviewed_at is distinct from old.reviewed_at) then
      raise exception 'Only managers can review reports.' using errcode = '42501';
    end if;
    if new.rating is not null and new.reviewed_at is null then
      new.reviewed_at := now();
      new.reviewed_by := auth.uid();
    end if;
    v_newly_submitted := new.submitted_at is not null and old.submitted_at is null;
  end if;
  if v_newly_submitted then
    perform public.notify(u.uid, 'report', 'Daily report: ' || p.full_name, to_char(new.report_date, 'DD Mon'), '/reports/daily')
       from public.users_with_perm('reports.view_team') as u (uid)
       join public.profiles p on p.id = new.employee_id
      where u.uid <> new.employee_id;
  end if;
  return new;
end $$;
create trigger daily_reports_guard before insert or update on public.daily_reports
  for each row execute function public.tg_daily_reports_guard();

-- ---------------------------------------------------------------------
-- Attendance (optional check-in / check-out with location)
-- ---------------------------------------------------------------------
create table public.attendance (
  id             uuid primary key default gen_random_uuid(),
  employee_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  work_date      date not null default public.ist_today(),
  check_in_at    timestamptz not null default now(),
  check_in_lat   double precision,
  check_in_lng   double precision,
  check_out_at   timestamptz,
  check_out_lat  double precision,
  check_out_lng  double precision,
  note           text,
  created_at     timestamptz not null default now(),
  unique (employee_id, work_date)
);

-- ---------------------------------------------------------------------
-- RPC: log a call in one round trip (activity + lead update + follow-up)
-- Runs as the caller, so RLS applies to every write.
-- ---------------------------------------------------------------------
create or replace function public.log_call(
  p_lead_id       uuid,
  p_outcome       text,
  p_duration_sec  int default null,
  p_notes         text default null,
  p_direction     text default 'outbound',
  p_stage_id      uuid default null,
  p_temperature   text default null,
  p_lost_reason   text default null,
  p_next_at       timestamptz default null,
  p_next_type     text default 'call',
  p_next_title    text default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_lead public.leads%rowtype;
begin
  select * into v_lead from public.leads where id = p_lead_id;
  if not found then raise exception 'Lead not found or not visible to you.'; end if;

  insert into public.activities (lead_id, type, direction, outcome, duration_sec, body)
  values (p_lead_id, 'call', coalesce(p_direction, 'outbound'), p_outcome, p_duration_sec, nullif(btrim(p_notes), ''))
  returning id into v_id;

  if p_stage_id is not null or p_temperature is not null or p_lost_reason is not null then
    update public.leads
       set stage_id    = coalesce(p_stage_id, stage_id),
           temperature = coalesce(p_temperature, temperature),
           lost_reason = coalesce(p_lost_reason, lost_reason)
     where id = p_lead_id;
  end if;

  -- The call completes this person's due call follow-ups on the lead.
  update public.tasks
     set status = 'done', outcome_note = coalesce(outcome_note, p_outcome)
   where lead_id = p_lead_id and assigned_to = auth.uid() and status = 'open'
     and type in ('call', 'whatsapp') and due_at < now() + interval '12 hours';

  if p_next_at is not null then
    insert into public.tasks (lead_id, title, type, due_at, assigned_to)
    values (p_lead_id, coalesce(nullif(btrim(p_next_title), ''), 'Follow up with ' || v_lead.name),
            coalesce(p_next_type, 'call'), p_next_at, auth.uid());
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.pipeline_stages enable row level security;
alter table public.lead_sources    enable row level security;
alter table public.call_outcomes   enable row level security;
alter table public.lost_reasons    enable row level security;
alter table public.leads           enable row level security;
alter table public.activities      enable row level security;
alter table public.tasks           enable row level security;
alter table public.daily_reports   enable row level security;
alter table public.attendance      enable row level security;

-- lists: everyone reads, settings admins edit
create policy "pipeline_stages: read" on public.pipeline_stages for select to authenticated using ((select public.is_active()));
create policy "pipeline_stages: manage" on public.pipeline_stages for all to authenticated
  using ((select public.has_perm('settings.manage'))) with check ((select public.has_perm('settings.manage')));
create policy "lead_sources: read" on public.lead_sources for select to authenticated using ((select public.is_active()));
create policy "lead_sources: manage" on public.lead_sources for all to authenticated
  using ((select public.has_perm('settings.manage'))) with check ((select public.has_perm('settings.manage')));
create policy "call_outcomes: read" on public.call_outcomes for select to authenticated using ((select public.is_active()));
create policy "call_outcomes: manage" on public.call_outcomes for all to authenticated
  using ((select public.has_perm('settings.manage'))) with check ((select public.has_perm('settings.manage')));
create policy "lost_reasons: read" on public.lost_reasons for select to authenticated using ((select public.is_active()));
create policy "lost_reasons: manage" on public.lost_reasons for all to authenticated
  using ((select public.has_perm('settings.manage'))) with check ((select public.has_perm('settings.manage')));

-- leads: own (assigned or created) unless "view all"
create policy "leads: read" on public.leads for select to authenticated
  using ((select public.is_active()) and (
    assigned_to = (select auth.uid()) or created_by = (select auth.uid()) or (select public.has_perm('leads.view_all'))));
create policy "leads: create" on public.leads for insert to authenticated
  with check ((select public.has_perm('leads.create')));
create policy "leads: update" on public.leads for update to authenticated
  using ((select public.is_active()) and (assigned_to = (select auth.uid()) or (select public.has_perm('leads.edit_all'))))
  with check ((select public.is_active()));
create policy "leads: delete" on public.leads for delete to authenticated
  using ((select public.has_perm('leads.delete')));

-- activities: visible with the lead, or your own
create policy "activities: read" on public.activities for select to authenticated
  using ((select public.is_active()) and (
    actor_id = (select auth.uid())
    or (select public.has_perm('leads.view_all'))
    or exists (select 1 from public.leads l where l.id = lead_id)));
create policy "activities: create" on public.activities for insert to authenticated
  with check ((select public.is_active()) and actor_id = (select auth.uid())
              and (lead_id is null or exists (select 1 from public.leads l where l.id = lead_id)));
create policy "activities: edit own" on public.activities for update to authenticated
  using (actor_id = (select auth.uid()) or (select public.has_perm('leads.edit_all')))
  with check (actor_id = (select auth.uid()) or (select public.has_perm('leads.edit_all')));
create policy "activities: delete" on public.activities for delete to authenticated
  using ((actor_id = (select auth.uid()) and type in ('note', 'call', 'whatsapp')) or (select public.has_perm('leads.delete')));

-- tasks
create policy "tasks: read" on public.tasks for select to authenticated
  using ((select public.is_active()) and (
    assigned_to = (select auth.uid()) or created_by = (select auth.uid()) or (select public.has_perm('tasks.view_all'))));
create policy "tasks: create" on public.tasks for insert to authenticated
  with check ((select public.is_active()));
create policy "tasks: update" on public.tasks for update to authenticated
  using (assigned_to = (select auth.uid()) or created_by = (select auth.uid()) or (select public.has_perm('tasks.view_all')))
  with check ((select public.is_active()));
create policy "tasks: delete" on public.tasks for delete to authenticated
  using (created_by = (select auth.uid()) or (select public.has_perm('tasks.view_all')));

-- daily reports
create policy "daily_reports: read" on public.daily_reports for select to authenticated
  using (employee_id = (select auth.uid()) or (select public.has_perm('reports.view_team')));
create policy "daily_reports: write own" on public.daily_reports for insert to authenticated
  with check (employee_id = (select auth.uid()) and (select public.is_active()));
create policy "daily_reports: update" on public.daily_reports for update to authenticated
  using (employee_id = (select auth.uid()) or (select public.has_perm('reports.view_team')))
  with check (employee_id = (select auth.uid()) or (select public.has_perm('reports.view_team')));

-- attendance
create policy "attendance: read" on public.attendance for select to authenticated
  using (employee_id = (select auth.uid()) or (select public.has_perm('attendance.view_team')));
create policy "attendance: check in" on public.attendance for insert to authenticated
  with check (employee_id = (select auth.uid()) and (select public.is_active()));
create policy "attendance: check out" on public.attendance for update to authenticated
  using (employee_id = (select auth.uid()) or (select public.has_perm('attendance.view_team')))
  with check (employee_id = (select auth.uid()) or (select public.has_perm('attendance.view_team')));

commit;
