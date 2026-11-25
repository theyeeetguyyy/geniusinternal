-- =====================================================================
-- Genius OS · 0700 · Storage buckets and API grants
--   media : public images (product photos, company photos, logos)
--   files : private (documents, receipts, quote PDFs and 3D renders)
--           employees/<user id>/... is limited to that person + team admins
-- The anon role gets nothing: every request must be signed in.
-- =====================================================================

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media', 'media', true, 10485760,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml']),
  ('files', 'files', false, 26214400, null)
on conflict (id) do nothing;

create policy "media: read" on storage.objects for select to authenticated
  using (bucket_id = 'media');
create policy "media: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_active()));
create policy "media: update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (owner_id = (select auth.uid())::text or (select public.has_perm('settings.manage'))));
create policy "media: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (owner_id = (select auth.uid())::text or (select public.has_perm('settings.manage'))));

create policy "files: read" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (select public.is_active())
         and ((storage.foldername(name))[1] is distinct from 'employees'
              or (storage.foldername(name))[2] = (select auth.uid())::text
              or (select public.has_perm('team.manage'))));
create policy "files: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (select public.is_active())
              and ((storage.foldername(name))[1] is distinct from 'employees'
                   or (storage.foldername(name))[2] = (select auth.uid())::text
                   or (select public.has_perm('team.manage'))));
create policy "files: update" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (owner_id = (select auth.uid())::text or (select public.has_perm('settings.manage'))));
create policy "files: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (owner_id = (select auth.uid())::text or (select public.has_perm('settings.manage'))));

-- ---------------------------------------------------------------------
-- Grants: signed-in users only. RLS decides row by row.
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- The ledger and audit trail are append-only from the API.
revoke update, delete on public.stock_movements from authenticated;
revoke insert, update, delete on public.audit_log from authenticated;
revoke insert, update, delete on public.permissions from authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;

-- The server (secret key) keeps full access.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Server-only / trigger-only functions.
revoke execute on function public.record_quote_view(text, text, text) from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.notify(uuid, text, text, text, text) from authenticated;
revoke execute on function public.next_doc_number(text) from authenticated;
revoke execute on function public.users_with_perm(text) from authenticated;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from public, anon;

commit;
