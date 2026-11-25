-- =====================================================================
-- Genius OS · 1100 · New leads start in the first active stage by default
-- (the trigger already did this; a column default makes it explicit and
-- lets API clients omit stage_id).
-- =====================================================================

begin;

create or replace function public.default_lead_stage()
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.pipeline_stages where active and kind = 'open' order by sort limit 1
$$;

alter table public.leads alter column stage_id set default public.default_lead_stage();

commit;
