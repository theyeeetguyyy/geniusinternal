-- =====================================================================
-- Genius OS · 0600 · Reporting
-- Numbers behind the dashboards and daily scorecards. Team-wide rows
-- need reports.view_team; everyone else only ever sees their own row.
-- Date ranges are inclusive IST calendar days.
-- =====================================================================

begin;

create or replace function public.team_performance(p_from date, p_to date)
returns table (
  user_id            uuid,
  full_name          text,
  employee_code      text,
  role_name          text,
  avatar_url         text,
  targets            jsonb,
  calls              bigint,
  connected          bigint,
  positive           bigint,
  talk_sec           bigint,
  whatsapp           bigint,
  notes              bigint,
  visits             bigint,
  active_days        bigint,
  first_activity_at  timestamptz,
  last_activity_at   timestamptz,
  leads_created      bigint,
  leads_won          bigint,
  won_value          numeric,
  tasks_done         bigint,
  tasks_due          bigint,
  tasks_overdue      bigint,
  quotes_created     bigint,
  quotes_sent        bigint,
  quotes_sent_value  numeric,
  reports_submitted  bigint,
  payments_value     numeric
) language sql stable security definer set search_path = '' as $$
  with bounds as (
    select public.ist_day_start(p_from) as t0, public.ist_day_start(p_to + 1) as t1
  ),
  people as (
    select p.id, p.full_name, p.employee_code, r.name as role_name, p.avatar_url, p.targets
      from public.profiles p
      left join public.roles r on r.id = p.role_id
     where p.active and (p.id = auth.uid() or public.has_perm('reports.view_team'))
  ),
  act as (
    select a.actor_id as uid,
           count(*) filter (where a.type = 'call') as calls,
           count(*) filter (where a.type = 'call' and o.connected) as connected,
           count(*) filter (where a.type = 'call' and o.positive) as positive,
           coalesce(sum(a.duration_sec) filter (where a.type = 'call'), 0)::bigint as talk_sec,
           count(*) filter (where a.type = 'whatsapp') as whatsapp,
           count(*) filter (where a.type = 'note') as notes,
           count(*) filter (where a.type = 'site_visit') as visits,
           count(distinct public.ist_date(a.occurred_at)) as active_days,
           min(a.occurred_at) as first_at,
           max(a.occurred_at) as last_at
      from public.activities a
      cross join bounds b
      left join public.call_outcomes o on o.key = a.outcome
     where a.occurred_at >= b.t0 and a.occurred_at < b.t1
       and a.type in ('call', 'note', 'whatsapp', 'email', 'meeting', 'site_visit')
     group by a.actor_id
  ),
  created as (
    select l.created_by as uid, count(*) as n
      from public.leads l cross join bounds b
     where l.created_at >= b.t0 and l.created_at < b.t1
     group by l.created_by
  ),
  won as (
    select l.assigned_to as uid,
           count(*) as n,
           coalesce(sum(coalesce((select max(q.total) from public.quotes q
                                   where q.lead_id = l.id and q.status = 'accepted'), l.expected_value, 0)), 0) as value
      from public.leads l cross join bounds b
     where l.won_at >= b.t0 and l.won_at < b.t1
     group by l.assigned_to
  ),
  tsk as (
    select t.assigned_to as uid,
           count(*) filter (where t.status = 'done' and t.done_at >= b.t0 and t.done_at < b.t1) as done,
           count(*) filter (where t.due_at >= b.t0 and t.due_at < b.t1) as due,
           count(*) filter (where t.status = 'open' and t.due_at < now()) as overdue
      from public.tasks t cross join bounds b
     group by t.assigned_to
  ),
  qc as (
    select q.owner_id as uid,
           count(*) filter (where q.created_at >= b.t0 and q.created_at < b.t1) as created,
           count(*) filter (where q.sent_at >= b.t0 and q.sent_at < b.t1) as sent,
           coalesce(sum(q.total) filter (where q.sent_at >= b.t0 and q.sent_at < b.t1), 0) as sent_value
      from public.quotes q cross join bounds b
     group by q.owner_id
  ),
  rep as (
    select d.employee_id as uid, count(*) as n
      from public.daily_reports d
     where d.report_date between p_from and p_to and d.submitted_at is not null
     group by d.employee_id
  ),
  pay as (
    select pm.received_by as uid, coalesce(sum(pm.amount), 0) as value
      from public.payments pm
     where pm.received_on between p_from and p_to
     group by pm.received_by
  )
  select p.id, p.full_name, p.employee_code, p.role_name, p.avatar_url, p.targets,
         coalesce(act.calls, 0), coalesce(act.connected, 0), coalesce(act.positive, 0), coalesce(act.talk_sec, 0),
         coalesce(act.whatsapp, 0), coalesce(act.notes, 0), coalesce(act.visits, 0), coalesce(act.active_days, 0),
         act.first_at, act.last_at,
         coalesce(created.n, 0), coalesce(won.n, 0), coalesce(won.value, 0),
         coalesce(tsk.done, 0), coalesce(tsk.due, 0), coalesce(tsk.overdue, 0),
         coalesce(qc.created, 0), coalesce(qc.sent, 0), coalesce(qc.sent_value, 0),
         coalesce(rep.n, 0), coalesce(pay.value, 0)
    from people p
    left join act     on act.uid = p.id
    left join created on created.uid = p.id
    left join won     on won.uid = p.id
    left join tsk     on tsk.uid = p.id
    left join qc      on qc.uid = p.id
    left join rep     on rep.uid = p.id
    left join pay     on pay.uid = p.id
   order by coalesce(act.calls, 0) desc, p.full_name
$$;

-- Day-by-day activity for charts (one row per person per active day).
create or replace function public.activity_series(p_from date, p_to date)
returns table (day date, user_id uuid, calls bigint, connected bigint, positive bigint, other bigint)
language sql stable security definer set search_path = '' as $$
  select public.ist_date(a.occurred_at) as day,
         a.actor_id,
         count(*) filter (where a.type = 'call'),
         count(*) filter (where a.type = 'call' and o.connected),
         count(*) filter (where a.type = 'call' and o.positive),
         count(*) filter (where a.type <> 'call')
    from public.activities a
    left join public.call_outcomes o on o.key = a.outcome
   where a.occurred_at >= public.ist_day_start(p_from)
     and a.occurred_at < public.ist_day_start(p_to + 1)
     and a.type in ('call', 'note', 'whatsapp', 'email', 'meeting', 'site_visit')
     and (a.actor_id = auth.uid() or public.has_perm('reports.view_team'))
   group by 1, 2
   order by 1, 2
$$;

-- Leads per stage (respects what the caller may see).
create or replace function public.pipeline_summary()
returns table (stage_id uuid, key text, name text, kind text, color text, sort int, leads bigint, value numeric)
language sql stable security invoker set search_path = '' as $$
  select s.id, s.key, s.name, s.kind, s.color, s.sort, count(l.id), coalesce(sum(l.expected_value), 0)
    from public.pipeline_stages s
    left join public.leads l on l.stage_id = s.id
   where s.active
   group by s.id
   order by s.sort
$$;

-- Headline numbers for a period (respects what the caller may see).
create or replace function public.dashboard_kpis(p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with b as (select public.ist_day_start(p_from) as t0, public.ist_day_start(p_to + 1) as t1)
  select jsonb_build_object(
    'leads_new',        (select count(*) from public.leads l, b where l.created_at >= b.t0 and l.created_at < b.t1),
    'leads_won',        (select count(*) from public.leads l, b where l.won_at >= b.t0 and l.won_at < b.t1),
    'leads_lost',       (select count(*) from public.leads l, b where l.lost_at >= b.t0 and l.lost_at < b.t1),
    'leads_open',       (select count(*) from public.leads l where l.status = 'open'),
    'leads_untouched',  (select count(*) from public.leads l where l.status = 'open' and l.last_activity_at is null),
    'pipeline_value',   (select coalesce(sum(l.expected_value), 0) from public.leads l where l.status = 'open'),
    'calls',            (select count(*) from public.activities a, b where a.type = 'call' and a.occurred_at >= b.t0 and a.occurred_at < b.t1),
    'calls_connected',  (select count(*) from public.activities a join public.call_outcomes o on o.key = a.outcome, b
                          where a.type = 'call' and o.connected and a.occurred_at >= b.t0 and a.occurred_at < b.t1),
    'quotes_sent',      (select count(*) from public.quotes q, b where q.sent_at >= b.t0 and q.sent_at < b.t1),
    'quotes_sent_value',(select coalesce(sum(q.total), 0) from public.quotes q, b where q.sent_at >= b.t0 and q.sent_at < b.t1),
    'quotes_accepted',  (select count(*) from public.quotes q, b where q.accepted_at >= b.t0 and q.accepted_at < b.t1),
    'booked_value',     (select coalesce(sum(q.total), 0) from public.quotes q, b where q.accepted_at >= b.t0 and q.accepted_at < b.t1),
    'payments',         (select coalesce(sum(p.amount), 0) from public.payments p where p.received_on between p_from and p_to),
    'expenses',         (select coalesce(sum(e.amount), 0) from public.expenses e where e.paid_on between p_from and p_to and e.status <> 'rejected'),
    'tasks_overdue',    (select count(*) from public.tasks t where t.status = 'open' and t.due_at < now()),
    'projects_active',  (select count(*) from public.projects p where p.status = 'active'),
    'low_stock',        (select count(*) from public.product_stock s join public.products p on p.id = s.product_id where s.low and p.active)
  )
$$;

commit;
