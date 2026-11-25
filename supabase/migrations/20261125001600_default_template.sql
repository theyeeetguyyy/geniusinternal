-- One call to make a quote template the default for new quotes (only one default at a time).
begin;

create or replace function public.set_default_template(p_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.has_perm('quotes.templates') then
    raise exception 'You need the "Manage quote templates" permission.' using errcode = '42501';
  end if;
  update public.quote_templates set is_default = false where is_default and id <> p_id;
  update public.quote_templates set is_default = true, active = true where id = p_id;
  if not found then
    raise exception 'Template not found.' using errcode = 'P0002';
  end if;
end $$;

revoke execute on function public.set_default_template(uuid) from public, anon;
grant execute on function public.set_default_template(uuid) to authenticated;

commit;
