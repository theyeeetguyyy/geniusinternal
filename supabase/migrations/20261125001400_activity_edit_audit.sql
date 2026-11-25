-- Timeline entries can now be edited and deleted from the app.
-- 1. Authors may delete any entry they typed themselves (not just notes, calls and WhatsApp).
-- 2. Edits and deletes of timeline entries are kept in the audit log, so the owner can always
--    see what was changed or removed and by whom.
begin;

drop policy "activities: delete" on public.activities;
create policy "activities: delete" on public.activities for delete to authenticated
  using (
    (actor_id = (select auth.uid()) and type in ('note', 'call', 'whatsapp', 'email', 'site_visit', 'meeting'))
    or (select public.has_perm('leads.delete')));

create trigger activities_audit after update or delete on public.activities
  for each row execute function public.tg_audit();

commit;
