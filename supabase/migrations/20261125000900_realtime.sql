-- =====================================================================
-- Genius OS · 0900 · Realtime
-- Live notification toasts. Realtime respects RLS: people only receive
-- their own rows.
-- =====================================================================

begin;

alter publication supabase_realtime add table public.notifications;

commit;
