-- Payments and expenses can now be edited, deleted and un-approved from the app.
-- 1. Editing or deleting a payment keeps its "Payment received" timeline entry in step.
-- 2. Un-verifying a payment clears the verified time; moving an expense back to
--    "pending" clears the approver.
-- 3. Only accounts can change who received a payment or who paid an expense.
begin;

create or replace function public.tg_payments_sync_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.activities where type = 'payment' and meta ->> 'payment_id' = old.id::text;
    return old;
  end if;
  if new.amount is distinct from old.amount or new.mode is distinct from old.mode then
    update public.activities
       set body = 'Payment received: ₹' || to_char(new.amount, 'FM99,99,99,99,990'),
           meta = coalesce(meta, '{}'::jsonb) || jsonb_build_object('amount', new.amount, 'mode', new.mode)
     where type = 'payment' and meta ->> 'payment_id' = new.id::text;
  end if;
  return new;
end $$;
create trigger payments_sync_activity after update or delete on public.payments
  for each row execute function public.tg_payments_sync_activity();

create or replace function public.tg_payments_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if (new.verified_by is distinct from old.verified_by or new.verified_at is distinct from old.verified_at)
     and not public.has_perm('accounts.manage') then
    raise exception 'Only accounts can verify payments.' using errcode = '42501';
  end if;
  if not public.has_perm('accounts.manage') then
    new.received_by := old.received_by;
  end if;
  if new.verified_by is null then
    new.verified_at := null;
  elsif new.verified_at is null then
    new.verified_at := now();
  end if;
  return new;
end $$;

create or replace function public.tg_expenses_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'pending' and not public.has_perm('accounts.manage') then
      new.status := 'pending';
    end if;
    if new.status <> 'pending' then
      new.approved_by := auth.uid();
      new.approved_at := now();
    end if;
    return new;
  end if;
  if not public.has_perm('accounts.manage') then
    new.paid_by := old.paid_by;
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
  end if;
  if new.status is distinct from old.status then
    if not public.has_perm('accounts.manage') then
      raise exception 'Only accounts can approve or reject expenses.' using errcode = '42501';
    end if;
    if new.status = 'pending' then
      new.approved_by := null;
      new.approved_at := null;
    else
      new.approved_by := auth.uid();
      new.approved_at := now();
    end if;
  end if;
  return new;
end $$;

commit;
