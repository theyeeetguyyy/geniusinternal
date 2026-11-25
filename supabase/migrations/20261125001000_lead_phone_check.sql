-- =====================================================================
-- Genius OS · 1000 · Duplicate check while adding a lead
-- Tells the caller if a phone number already exists and who owns it,
-- without exposing the lead itself unless they are allowed to see it.
-- =====================================================================

begin;

create or replace function public.check_lead_phone(p_phone text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_phone text := public.normalize_phone(p_phone);
  v_lead  public.leads%rowtype;
  v_owner text;
  v_stage text;
  v_visible boolean;
begin
  if not public.is_active() or v_phone is null or length(v_phone) < 11 then
    return jsonb_build_object('exists', false);
  end if;
  select * into v_lead from public.leads where phone = v_phone or alt_phone = v_phone limit 1;
  if not found then
    return jsonb_build_object('exists', false, 'phone', v_phone);
  end if;
  select full_name into v_owner from public.profiles where id = v_lead.assigned_to;
  select name into v_stage from public.pipeline_stages where id = v_lead.stage_id;
  v_visible := v_lead.assigned_to = auth.uid() or v_lead.created_by = auth.uid() or public.has_perm('leads.view_all');
  return jsonb_build_object(
    'exists', true,
    'phone', v_phone,
    'visible', v_visible,
    'id', case when v_visible then v_lead.id end,
    'name', case when v_visible then v_lead.name end,
    'owner', v_owner,
    'stage', v_stage,
    'status', v_lead.status);
end $$;

revoke execute on function public.check_lead_phone(text) from public, anon;
grant execute on function public.check_lead_phone(text) to authenticated;

commit;
