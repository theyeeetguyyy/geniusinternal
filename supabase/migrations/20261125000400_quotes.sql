-- =====================================================================
-- Genius OS · 0400 · Quotes
-- A quote is one JSON document (rendered by the quote engine) plus
-- denormalised columns for lists and reports. Sent versions are frozen
-- in quote_versions. Share links are tracked when the customer opens them.
-- =====================================================================

begin;

create table public.quote_templates (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text not null default '',
  segment     text not null default 'residential'
                check (segment in ('residential', 'society', 'commercial', 'industrial', 'institutional')),
  theme       text not null default 'navy',
  data        jsonb not null default '{}'::jsonb, -- partial quote: merged over the engine defaults
  is_default  boolean not null default false,
  active      boolean not null default true,
  sort        int not null default 100,
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index quote_templates_single_default on public.quote_templates (is_default) where is_default;
create trigger quote_templates_updated before update on public.quote_templates
  for each row execute function public.tg_set_updated_at();
create trigger quote_templates_audit after insert or update or delete on public.quote_templates
  for each row execute function public.tg_audit('data');

create table public.quotes (
  id              uuid primary key default gen_random_uuid(),
  number          text unique,
  lead_id         uuid references public.leads (id) on delete set null,
  template_id     uuid references public.quote_templates (id) on delete set null,
  status          text not null default 'draft'
                    check (status in ('draft', 'sent', 'accepted', 'rejected', 'expired')),
  client_name     text not null default '',
  client_phone    text,
  city            text,
  segment         text not null default 'residential',
  kwp             numeric(10, 3),
  total           numeric(14, 2),
  net             numeric(14, 2),
  theme           text not null default 'navy',
  data            jsonb not null default '{}'::jsonb,
  version         int not null default 1,
  owner_id        uuid references public.profiles (id) on delete set null default auth.uid(),
  issue_date      date not null default public.ist_today(),
  valid_until     date,
  sent_at         timestamptz,
  accepted_at     timestamptz,
  rejected_at     timestamptz,
  reject_reason   text,
  share_token     text unique,
  share_enabled   boolean not null default false,
  view_count      int not null default 0,
  last_viewed_at  timestamptz,
  pdf_path        text,
  pdf_version     int,
  renders         jsonb not null default '{}'::jsonb, -- { key, roof, building } storage paths of 3D renders
  search          text generated always as (
                    lower(coalesce(number, '') || ' ' || client_name || ' ' || coalesce(client_phone, '') || ' ' || coalesce(city, ''))) stored,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index quotes_owner_idx   on public.quotes (owner_id, updated_at desc);
create index quotes_lead_idx    on public.quotes (lead_id);
create index quotes_status_idx  on public.quotes (status, updated_at desc);
create index quotes_search_idx  on public.quotes using gin (search extensions.gin_trgm_ops);

create table public.quote_versions (
  id         uuid primary key default gen_random_uuid(),
  quote_id   uuid not null references public.quotes (id) on delete cascade,
  version    int not null,
  data       jsonb not null,
  totals     jsonb not null default '{}'::jsonb,
  note       text,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (quote_id, version)
);

create table public.quote_views (
  id        uuid primary key default gen_random_uuid(),
  quote_id  uuid not null references public.quotes (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  user_agent text,
  ip_hash   text
);
create index quote_views_quote_idx on public.quote_views (quote_id, viewed_at desc);

-- Number, validity and status timestamps.
create or replace function public.tg_quotes_before()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_valid int;
begin
  if tg_op = 'INSERT' then
    if new.number is null or btrim(new.number) = '' then
      new.number := public.next_doc_number('quote');
    end if;
    new.owner_id := coalesce(new.owner_id, auth.uid());
  end if;

  if new.valid_until is null then
    v_valid := case when (new.data #>> '{meta,validDays}') ~ '^[0-9]{1,4}$'
                    then (new.data #>> '{meta,validDays}')::int else 15 end;
    new.valid_until := new.issue_date + v_valid;
  end if;

  if tg_op = 'UPDATE' then
    if new.status = 'sent' and old.status <> 'sent' and new.sent_at is null then new.sent_at := now(); end if;
    if new.status = 'accepted' and old.status <> 'accepted' then new.accepted_at := now(); end if;
    if new.status = 'rejected' and old.status <> 'rejected' then new.rejected_at := now(); end if;
    if new.status = 'draft' then new.accepted_at := null; new.rejected_at := null; new.reject_reason := null; end if;
    if new.owner_id is distinct from old.owner_id and auth.uid() is not null and not public.has_perm('quotes.edit_all') then
      raise exception 'Only quote admins can change the owner.' using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;
  return new;
end $$;
create trigger quotes_before before insert or update on public.quotes
  for each row execute function public.tg_quotes_before();

-- Timeline + pipeline: a sent quote moves an open lead to "Quotation sent".
create or replace function public.tg_quotes_after()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_stage   uuid;
  v_sort    int;
  v_current int;
begin
  if new.lead_id is null then return null; end if;

  if tg_op = 'INSERT' then
    insert into public.activities (lead_id, type, body, actor_id, meta)
    values (new.lead_id, 'quote', 'Quote ' || new.number || ' created', coalesce(auth.uid(), new.owner_id),
            jsonb_build_object('quote_id', new.id, 'number', new.number, 'event', 'created'));
    return null;
  end if;

  if new.status is distinct from old.status then
    insert into public.activities (lead_id, type, body, actor_id, meta)
    values (new.lead_id, 'quote', 'Quote ' || new.number || ' marked ' || new.status, coalesce(auth.uid(), new.owner_id),
            jsonb_build_object('quote_id', new.id, 'number', new.number, 'event', new.status, 'total', new.total));

    if new.status = 'sent' then
      select id, sort into v_stage, v_sort from public.pipeline_stages where key = 'quotation';
      select s.sort into v_current from public.leads l join public.pipeline_stages s on s.id = l.stage_id
       where l.id = new.lead_id and l.status = 'open';
      if v_stage is not null and v_current is not null and v_current < v_sort then
        update public.leads set stage_id = v_stage where id = new.lead_id;
      end if;
    end if;
  end if;
  return null;
end $$;
create trigger quotes_after after insert or update on public.quotes
  for each row execute function public.tg_quotes_after();

create trigger quotes_audit after insert or update or delete on public.quotes
  for each row execute function public.tg_audit('data', 'renders', 'view_count', 'last_viewed_at');

-- Freeze the current document as a numbered version (on send, or by hand).
create or replace function public.snapshot_quote(p_quote_id uuid, p_note text default null, p_totals jsonb default '{}'::jsonb)
returns int language plpgsql security invoker set search_path = '' as $$
declare
  v_q public.quotes%rowtype;
  v_next int;
begin
  select * into v_q from public.quotes where id = p_quote_id;
  if not found then raise exception 'Quote not found or not visible to you.'; end if;
  select coalesce(max(version), 0) + 1 into v_next from public.quote_versions where quote_id = p_quote_id;
  insert into public.quote_versions (quote_id, version, data, totals, note)
  values (p_quote_id, v_next, v_q.data, coalesce(p_totals, '{}'::jsonb), p_note);
  update public.quotes set version = v_next where id = p_quote_id;
  return v_next;
end $$;

-- Customer opened the share link. Called by the server with the secret key.
create or replace function public.record_quote_view(p_token text, p_user_agent text default null, p_ip_hash text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_q public.quotes%rowtype;
begin
  select * into v_q from public.quotes where share_token = p_token and share_enabled;
  if not found then return null; end if;
  insert into public.quote_views (quote_id, user_agent, ip_hash) values (v_q.id, p_user_agent, p_ip_hash);
  update public.quotes set view_count = view_count + 1, last_viewed_at = now() where id = v_q.id;
  -- Ping the owner at most once every 30 minutes.
  if v_q.last_viewed_at is null or v_q.last_viewed_at < now() - interval '30 minutes' then
    perform public.notify(v_q.owner_id, 'quote_view', v_q.client_name || ' opened quote ' || v_q.number,
                          'Good time for a follow-up call.', '/quotes/' || v_q.id);
    if v_q.lead_id is not null then
      insert into public.activities (lead_id, type, body, actor_id, meta)
      values (v_q.lead_id, 'quote', 'Customer opened quote ' || v_q.number, null,
              jsonb_build_object('quote_id', v_q.id, 'event', 'viewed'));
    end if;
  end if;
  return v_q.id;
end $$;
revoke execute on function public.record_quote_view(text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.quote_templates enable row level security;
alter table public.quotes          enable row level security;
alter table public.quote_versions  enable row level security;
alter table public.quote_views     enable row level security;

create policy "quote_templates: read" on public.quote_templates for select to authenticated using ((select public.is_active()));
create policy "quote_templates: manage" on public.quote_templates for all to authenticated
  using ((select public.has_perm('quotes.templates'))) with check ((select public.has_perm('quotes.templates')));

create policy "quotes: read" on public.quotes for select to authenticated
  using ((select public.is_active()) and (owner_id = (select auth.uid()) or (select public.has_perm('quotes.view_all'))));
create policy "quotes: create" on public.quotes for insert to authenticated
  with check ((select public.has_perm('quotes.create')));
create policy "quotes: update" on public.quotes for update to authenticated
  using ((select public.is_active()) and (owner_id = (select auth.uid()) or (select public.has_perm('quotes.edit_all'))))
  with check ((select public.is_active()));
create policy "quotes: delete" on public.quotes for delete to authenticated
  using ((select public.has_perm('quotes.delete')) or (owner_id = (select auth.uid()) and status = 'draft'));

create policy "quote_versions: read" on public.quote_versions for select to authenticated
  using (exists (select 1 from public.quotes q where q.id = quote_id));
create policy "quote_versions: add" on public.quote_versions for insert to authenticated
  with check (exists (select 1 from public.quotes q where q.id = quote_id
                       and (q.owner_id = (select auth.uid()) or (select public.has_perm('quotes.edit_all')))));

create policy "quote_views: read" on public.quote_views for select to authenticated
  using (exists (select 1 from public.quotes q where q.id = quote_id));

commit;
