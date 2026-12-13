-- =====================================================================
-- Genius OS · 2000 · Service overview: one row per plant with its next
-- visit and counts, so the list never has to load every visit.
-- security_invoker: the caller's RLS on service_sites / service_visits applies.
-- =====================================================================

begin;

create view public.service_sites_overview with (security_invoker = true) as
select s.*,
       nv.id         as next_visit_id,
       nv.due_date   as next_due,
       nv.kind       as next_kind,
       nv.visit_no   as next_visit_no,
       coalesce(c.overdue, 0)  as overdue_count,
       coalesce(c.done, 0)     as done_count,
       coalesce(c.pending, 0)  as pending_count,
       c.last_done
  from public.service_sites s
  left join lateral (
    select v.id, v.due_date, v.kind, v.visit_no
      from public.service_visits v
     where v.site_id = s.id and v.status = 'pending'
     order by v.due_date, v.visit_no nulls last
     limit 1
  ) nv on true
  left join lateral (
    select count(*) filter (where v.status = 'pending' and v.due_date < public.ist_today())::int as overdue,
           count(*) filter (where v.status = 'done')::int as done,
           count(*) filter (where v.status = 'pending')::int as pending,
           max(v.done_date) as last_done
      from public.service_visits v
     where v.site_id = s.id
  ) c on true;

revoke all on public.service_sites_overview from anon;
grant select on public.service_sites_overview to authenticated;

commit;
