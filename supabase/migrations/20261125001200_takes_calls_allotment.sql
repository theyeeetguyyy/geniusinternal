-- =====================================================================
-- Genius OS · 1200 · Who takes calls, and allotting work
-- Owners and managers supervise and allot; callers call. New leads added
-- by a supervisor are allotted to the least busy caller (or kept in the
-- unassigned pool), never to the supervisor.
-- =====================================================================

begin;

alter table public.profiles add column if not exists takes_calls boolean not null default true;

-- Supervisors and accounts do not take calls by default.
update public.profiles p
   set takes_calls = false
  from public.roles r
 where r.id = p.role_id
   and (r.is_owner or r.name in ('Manager', 'Accounts'));

-- Only team admins may change who takes calls (extend the guard).
create or replace function public.tg_profiles_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_owner_role uuid;
  v_owner_count int;
begin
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
       or new.takes_calls is distinct from old.takes_calls
       or new.id <> auth.uid() then
      raise exception 'Only team admins can change this employee field.' using errcode = '42501';
    end if;
  end if;

  select id into v_owner_role from public.roles where is_owner;
  if (new.role_id is distinct from old.role_id)
     and (new.role_id = v_owner_role or old.role_id = v_owner_role)
     and not public.is_owner() then
    raise exception 'Only an owner can change owner access.' using errcode = '42501';
  end if;

  if old.role_id = v_owner_role and (new.role_id is distinct from old.role_id or not new.active) then
    select count(*) into v_owner_count from public.profiles
     where role_id = v_owner_role and active and id <> old.id;
    if v_owner_count = 0 then
      raise exception 'At least one active owner is required.';
    end if;
  end if;
  return new;
end $$;

-- New employees: owners and managers do not take calls unless switched on later.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role uuid;
  v_code text;
  v_supervisor boolean;
begin
  if not exists (select 1 from public.profiles) then
    select id into v_role from public.roles where is_owner;
  else
    v_role := nullif(v_meta ->> 'role_id', '')::uuid;
    if v_role is null then
      select id into v_role from public.roles where is_default;
    end if;
  end if;

  select (r.is_owner or r.name in ('Manager', 'Accounts')) into v_supervisor from public.roles r where r.id = v_role;

  v_code := nullif(trim(v_meta ->> 'employee_code'), '');
  if v_code is null then
    v_code := public.next_doc_number('employee');
  end if;

  insert into public.profiles (id, employee_code, full_name, email, phone, role_id, department, designation, joined_on, takes_calls)
  values (
    new.id,
    upper(v_code),
    coalesce(nullif(trim(v_meta ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(v_meta ->> 'phone', ''),
    v_role,
    nullif(v_meta ->> 'department', ''),
    nullif(v_meta ->> 'designation', ''),
    coalesce(nullif(v_meta ->> 'joined_on', '')::date, public.ist_today()),
    coalesce((v_meta ->> 'takes_calls')::boolean, not coalesce(v_supervisor, false))
  );
  return new;
end $$;

-- The active caller with the fewest open leads (ties broken randomly).
create or replace function public.least_busy_caller()
returns uuid language sql volatile security definer set search_path = '' as $$
  select p.id
    from public.profiles p
    left join public.leads l on l.assigned_to = p.id and l.status = 'open'
   where p.active and p.takes_calls
   group by p.id
   order by count(l.id), random()
   limit 1
$$;

-- Lead owner default: the creator only if they take calls; otherwise unassigned.
create or replace function public.tg_leads_before()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_kind text;
  v_creator_calls boolean;
begin
  new.phone := public.normalize_phone(new.phone);
  new.alt_phone := public.normalize_phone(new.alt_phone);
  new.name := btrim(new.name);

  if tg_op = 'INSERT' then
    if new.stage_id is null then
      select id into new.stage_id from public.pipeline_stages where active and kind = 'open' order by sort limit 1;
    end if;
    if new.assigned_to is null and auth.uid() is not null then
      select takes_calls into v_creator_calls from public.profiles where id = auth.uid();
      if coalesce(v_creator_calls, false) then
        new.assigned_to := auth.uid();
      end if;
    end if;
  end if;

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

-- Share out unassigned open leads (or the given ones) across callers, least busy first.
create or replace function public.distribute_leads(p_lead_ids uuid[] default null)
returns int language plpgsql security invoker set search_path = '' as $$
declare
  v_lead uuid;
  v_to   uuid;
  v_n    int := 0;
begin
  if not public.has_perm('leads.assign') then
    raise exception 'You need the "Assign leads" permission.' using errcode = '42501';
  end if;
  for v_lead in
    select id from public.leads
     where status = 'open'
       and (case when p_lead_ids is null then assigned_to is null else id = any (p_lead_ids) end)
     order by created_at
  loop
    v_to := public.least_busy_caller();
    exit when v_to is null;
    update public.leads set assigned_to = v_to where id = v_lead;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

revoke execute on function public.least_busy_caller() from public, anon;
grant execute on function public.least_busy_caller() to authenticated;
revoke execute on function public.distribute_leads(uuid[]) from public, anon;
grant execute on function public.distribute_leads(uuid[]) to authenticated;

commit;
