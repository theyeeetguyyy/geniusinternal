-- =====================================================================
-- Genius OS · 0100 · Foundation
-- Roles + permissions (customisable from the app), profiles, settings,
-- document numbering, audit log, notifications, shared helpers.
-- Every function: SECURITY DEFINER only where needed, search_path = ''.
-- =====================================================================

begin;

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------
create or replace function public.tg_set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Business day boundaries are Indian Standard Time.
create or replace function public.ist_date(ts timestamptz)
returns date language sql immutable parallel safe set search_path = '' as $$
  select (ts at time zone 'Asia/Kolkata')::date
$$;

create or replace function public.ist_today()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

-- Start of an IST day as timestamptz (index friendly range filters).
create or replace function public.ist_day_start(d date)
returns timestamptz language sql immutable parallel safe set search_path = '' as $$
  select (d::timestamp at time zone 'Asia/Kolkata')
$$;

-- ---------------------------------------------------------------------
-- Permissions catalogue (seeded, read-only from the app)
-- ---------------------------------------------------------------------
create table public.permissions (
  key         text primary key,
  module      text not null,
  label       text not null,
  description text not null default '',
  sort        int  not null default 0
);

-- ---------------------------------------------------------------------
-- Roles (customisable). The owner role has every permission and is locked.
-- ---------------------------------------------------------------------
create table public.roles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text not null default '',
  color       text not null default 'slate',
  is_owner    boolean not null default false,
  is_default  boolean not null default false, -- given to new employees when none chosen
  sort        int not null default 100,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index roles_single_owner on public.roles (is_owner) where is_owner;
create unique index roles_single_default on public.roles (is_default) where is_default;
create trigger roles_updated before update on public.roles
  for each row execute function public.tg_set_updated_at();

create table public.role_permissions (
  role_id    uuid not null references public.roles (id) on delete cascade,
  permission text not null references public.permissions (key) on delete cascade on update cascade,
  primary key (role_id, permission)
);

-- ---------------------------------------------------------------------
-- Document numbering (quotes, projects, employees, purchase orders ...)
-- prefix tokens: {yy} = 26, {fy} = 26-27 (Indian financial year)
-- ---------------------------------------------------------------------
create table public.doc_sequences (
  key        text primary key,
  prefix     text not null,
  next_value bigint not null default 1,
  pad        int not null default 4,
  updated_at timestamptz not null default now()
);

create or replace function public.next_doc_number(seq_key text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_prefix text;
  v_value  bigint;
  v_pad    int;
  v_now    timestamp := now() at time zone 'Asia/Kolkata';
  v_yy     int := extract(year from v_now)::int % 100;
  v_fy     text;
begin
  update public.doc_sequences
     set next_value = next_value + 1, updated_at = now()
   where key = seq_key
  returning prefix, next_value - 1, pad into v_prefix, v_value, v_pad;
  if not found then
    raise exception 'Unknown document sequence %', seq_key;
  end if;
  v_fy := case when extract(month from v_now) >= 4
               then lpad(v_yy::text, 2, '0') || '-' || lpad(((v_yy + 1) % 100)::text, 2, '0')
               else lpad(((v_yy + 99) % 100)::text, 2, '0') || '-' || lpad(v_yy::text, 2, '0') end;
  return replace(replace(v_prefix, '{yy}', lpad(v_yy::text, 2, '0')), '{fy}', v_fy)
         || lpad(v_value::text, v_pad, '0');
end $$;

-- ---------------------------------------------------------------------
-- Profiles (one per auth user). Created by trigger when an admin adds
-- an employee through the app (server action with the secret key).
-- ---------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  employee_code text unique,
  full_name     text not null,
  email         text,
  phone         text,
  role_id       uuid references public.roles (id) on delete set null,
  manager_id    uuid references public.profiles (id) on delete set null,
  department    text,
  designation   text,
  avatar_url    text,
  joined_on     date,
  active        boolean not null default true,
  targets       jsonb not null default '{}'::jsonb,  -- {"calls_per_day":60,"connected_per_day":25,...}
  preferences   jsonb not null default '{}'::jsonb,
  last_seen_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role_id);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------
-- Access helpers used by every RLS policy.
-- Wrap calls as (select public.has_perm('x')) in policies so Postgres
-- evaluates them once per statement.
-- ---------------------------------------------------------------------
create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.active)
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p join public.roles r on r.id = p.role_id
     where p.id = auth.uid() and p.active and r.is_owner)
$$;

create or replace function public.has_perm(perm text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.profiles p
      join public.roles r on r.id = p.role_id
     where p.id = auth.uid()
       and p.active
       and (r.is_owner or exists (
             select 1 from public.role_permissions rp
              where rp.role_id = r.id and rp.permission = perm)))
$$;

-- Users holding a permission (for notifications to managers).
create or replace function public.users_with_perm(perm text)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id
    from public.profiles p
    join public.roles r on r.id = p.role_id
   where p.active
     and (r.is_owner or exists (
           select 1 from public.role_permissions rp
            where rp.role_id = r.id and rp.permission = perm))
$$;

-- One call on app start: who am I, my role, my permissions.
create or replace function public.my_access()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'profile', to_jsonb(p) - 'preferences',
    'preferences', p.preferences,
    'role', jsonb_build_object('id', r.id, 'name', r.name, 'color', r.color, 'is_owner', coalesce(r.is_owner, false)),
    'permissions', case
      when r.is_owner then (select coalesce(jsonb_agg(key order by key), '[]'::jsonb) from public.permissions)
      else (select coalesce(jsonb_agg(rp.permission order by rp.permission), '[]'::jsonb)
              from public.role_permissions rp where rp.role_id = r.id)
    end)
  from public.profiles p
  left join public.roles r on r.id = p.role_id
  where p.id = auth.uid() and p.active
$$;

-- ---------------------------------------------------------------------
-- Guard rails on profiles and roles
-- ---------------------------------------------------------------------
create or replace function public.tg_profiles_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_owner_role uuid;
  v_owner_count int;
begin
  -- Service role / SQL editor (no JWT user) is trusted.
  if auth.uid() is null then
    return new;
  end if;

  if not public.has_perm('team.manage') then
    if new.role_id is distinct from old.role_id
       or new.active is distinct from old.active
       or new.employee_code is distinct from old.employee_code
       or new.manager_id is distinct from old.manager_id
       or new.targets is distinct from old.targets
       or new.department is distinct from old.department
       or new.designation is distinct from old.designation
       or new.joined_on is distinct from old.joined_on
       or new.id <> auth.uid() then
      raise exception 'Only team admins can change this employee field.' using errcode = '42501';
    end if;
  end if;

  select id into v_owner_role from public.roles where is_owner;
  -- Only an owner can give or take the owner role.
  if (new.role_id is distinct from old.role_id)
     and (new.role_id = v_owner_role or old.role_id = v_owner_role)
     and not public.is_owner() then
    raise exception 'Only an owner can change owner access.' using errcode = '42501';
  end if;

  -- Never leave the company without an active owner.
  if old.role_id = v_owner_role and (new.role_id is distinct from old.role_id or not new.active) then
    select count(*) into v_owner_count from public.profiles
     where role_id = v_owner_role and active and id <> old.id;
    if v_owner_count = 0 then
      raise exception 'At least one active owner is required.';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.tg_profiles_guard();

create or replace function public.tg_roles_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.is_owner then raise exception 'The owner role cannot be deleted.'; end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and old.is_owner and (new.is_owner is distinct from old.is_owner) then
    raise exception 'The owner role cannot be changed.';
  end if;
  if tg_op = 'INSERT' and new.is_owner and exists (select 1 from public.roles where is_owner) then
    raise exception 'There is already an owner role.';
  end if;
  return new;
end $$;
create trigger roles_guard before insert or update or delete on public.roles
  for each row execute function public.tg_roles_guard();

-- ---------------------------------------------------------------------
-- New auth user -> profile. Metadata comes from the server action that
-- creates employees (signups are disabled), so it is trusted.
-- The very first user becomes the owner.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role uuid;
  v_code text;
begin
  if not exists (select 1 from public.profiles) then
    select id into v_role from public.roles where is_owner;
  else
    v_role := nullif(v_meta ->> 'role_id', '')::uuid;
    if v_role is null then
      select id into v_role from public.roles where is_default;
    end if;
  end if;

  v_code := nullif(trim(v_meta ->> 'employee_code'), '');
  if v_code is null then
    v_code := public.next_doc_number('employee');
  end if;

  insert into public.profiles (id, employee_code, full_name, email, phone, role_id, department, designation, joined_on)
  values (
    new.id,
    upper(v_code),
    coalesce(nullif(trim(v_meta ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(v_meta ->> 'phone', ''),
    v_role,
    nullif(v_meta ->> 'department', ''),
    nullif(v_meta ->> 'designation', ''),
    coalesce(nullif(v_meta ->> 'joined_on', '')::date, public.ist_today())
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- App settings: one JSON value per key (company, bank, quote defaults ...)
-- ---------------------------------------------------------------------
create table public.app_settings (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);
create trigger app_settings_updated before update on public.app_settings
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------
-- Audit log: who changed what, field by field.
-- Attach with: create trigger x_audit after insert or update or delete on t
--   for each row execute function public.tg_audit('col_to_skip', ...);
-- ---------------------------------------------------------------------
create table public.audit_log (
  id         bigint generated always as identity primary key,
  table_name text not null,
  row_id     text,
  action     text not null check (action in ('insert', 'update', 'delete')),
  actor_id   uuid default auth.uid(),
  changes    jsonb,
  at         timestamptz not null default now()
);
create index audit_log_row_idx on public.audit_log (table_name, row_id, at desc);
create index audit_log_actor_idx on public.audit_log (actor_id, at desc);

create or replace function public.tg_audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_skip text[] := array['updated_at', 'search']::text[] || coalesce(tg_argv::text[], '{}'::text[]);
  v_old  jsonb;
  v_new  jsonb;
  v_diff jsonb := '{}'::jsonb;
  v_key  text;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new) - v_skip;
    insert into public.audit_log (table_name, row_id, action, changes)
    values (tg_table_name, v_new ->> 'id', 'insert', v_new);
    return new;
  elsif tg_op = 'DELETE' then
    v_old := to_jsonb(old) - v_skip;
    insert into public.audit_log (table_name, row_id, action, changes)
    values (tg_table_name, v_old ->> 'id', 'delete', v_old);
    return old;
  end if;

  v_old := to_jsonb(old);
  v_new := to_jsonb(new);
  for v_key in select jsonb_object_keys(v_new) loop
    if v_key = any (v_skip) then continue; end if;
    if (v_old -> v_key) is distinct from (v_new -> v_key) then
      v_diff := v_diff || jsonb_build_object(v_key, jsonb_build_array(v_old -> v_key, v_new -> v_key));
    end if;
  end loop;
  if v_diff <> '{}'::jsonb then
    insert into public.audit_log (table_name, row_id, action, changes)
    values (tg_table_name, v_new ->> 'id', 'update', v_diff);
  end if;
  return new;
end $$;

create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function public.tg_audit('last_seen_at', 'preferences');
create trigger roles_audit after insert or update or delete on public.roles
  for each row execute function public.tg_audit();
create trigger app_settings_audit after insert or update or delete on public.app_settings
  for each row execute function public.tg_audit();

-- role_permissions has no id column: log as role_id:permission.
create or replace function public.tg_audit_role_permissions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log (table_name, row_id, action, changes)
    values ('role_permissions', new.role_id::text, 'insert', jsonb_build_object('permission', new.permission));
  else
    insert into public.audit_log (table_name, row_id, action, changes)
    values ('role_permissions', old.role_id::text, 'delete', jsonb_build_object('permission', old.permission));
  end if;
  return null;
end $$;
create trigger role_permissions_audit after insert or delete on public.role_permissions
  for each row execute function public.tg_audit_role_permissions();

-- ---------------------------------------------------------------------
-- In-app notifications
-- ---------------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null default 'info',
  title      text not null,
  body       text,
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create or replace function public.notify(p_user uuid, p_kind text, p_title text, p_body text default null, p_link text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select p_user, p_kind, p_title, p_body, p_link
   where p_user is not null
$$;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.permissions      enable row level security;
alter table public.roles            enable row level security;
alter table public.role_permissions enable row level security;
alter table public.doc_sequences    enable row level security;
alter table public.profiles         enable row level security;
alter table public.app_settings     enable row level security;
alter table public.audit_log        enable row level security;
alter table public.notifications    enable row level security;

create policy "permissions: read" on public.permissions
  for select to authenticated using ((select public.is_active()));

create policy "roles: read" on public.roles
  for select to authenticated using ((select public.is_active()));
create policy "roles: manage" on public.roles
  for all to authenticated
  using ((select public.has_perm('roles.manage')))
  with check ((select public.has_perm('roles.manage')));

create policy "role_permissions: read" on public.role_permissions
  for select to authenticated using ((select public.is_active()));
create policy "role_permissions: manage" on public.role_permissions
  for all to authenticated
  using ((select public.has_perm('roles.manage')))
  with check ((select public.has_perm('roles.manage')));

create policy "doc_sequences: read" on public.doc_sequences
  for select to authenticated using ((select public.has_perm('settings.manage')));
create policy "doc_sequences: manage" on public.doc_sequences
  for update to authenticated
  using ((select public.has_perm('settings.manage')))
  with check ((select public.has_perm('settings.manage')));

create policy "profiles: read" on public.profiles
  for select to authenticated using ((select public.is_active()) or id = (select auth.uid()));
create policy "profiles: update self or team admin" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select public.has_perm('team.manage')))
  with check (id = (select auth.uid()) or (select public.has_perm('team.manage')));

create policy "app_settings: read" on public.app_settings
  for select to authenticated using ((select public.is_active()));
create policy "app_settings: manage" on public.app_settings
  for all to authenticated
  using ((select public.has_perm('settings.manage')))
  with check ((select public.has_perm('settings.manage')));

create policy "audit_log: read" on public.audit_log
  for select to authenticated using ((select public.has_perm('audit.view')));

create policy "notifications: own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark read" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "notifications: delete own" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));

commit;
