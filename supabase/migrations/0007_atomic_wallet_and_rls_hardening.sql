-- ============================================================================
-- SideQuest Migration 0007: Atomic Wallet/Payout RPCs & RLS Hardening
-- ============================================================================
-- 1. Atomic SECURITY DEFINER RPCs with FOR UPDATE locking & idempotency keys:
--    - create_payout_request_atomic
--    - review_payout_request_atomic
--    - wallet_spend_atomic
--    - wallet_donate_atomic
--    - wallet_tip_atomic
-- 2. Tighten notifications INSERT RLS policy (remove with check (true))
-- 3. Revoke direct INSERT/UPDATE/DELETE from authenticated/anon on sensitive
--    ledger/audit/settings/escrow tables.

-- Ensure credit_ledger columns & unique idempotency constraint exist
alter table public.credit_ledger
  add column if not exists description text not null default '',
  add column if not exists ref_type text,
  add column if not exists ref_id text,
  add column if not exists idempotency_key text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_attribute a
      on a.attrelid = c.conrelid
     and a.attnum = any(c.conkey)
    where c.conrelid = 'public.credit_ledger'::regclass
      and c.contype = 'u'
      and a.attname = 'idempotency_key'
  ) then
    alter table public.credit_ledger
      add constraint credit_ledger_idempotency_key_unique unique (idempotency_key);
  end if;
end $$;

-- 1a. Atomic payout hold + payout_requests insert
create or replace function public.create_payout_request_atomic(
  p_payout_id uuid,
  p_user_id uuid,
  p_user_email text,
  p_user_name text,
  p_credits_amount integer,
  p_fee_percent integer,
  p_fee_credits integer,
  p_net_amount_php numeric,
  p_payout_method text,
  p_account_name text,
  p_account_number text
)
returns table(ok boolean, duplicate boolean, new_balance integer, error_message text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_idem_key text := 'payout-hold:' || p_payout_id::text;
  v_balance integer;
  v_inserted_id uuid;
begin
  if p_credits_amount is null or p_credits_amount < 50 then
    return query select false, false, 0, 'Minimum cash-out is 50 credits.'::text;
    return;
  end if;

  select credits_balance into v_balance
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    return query select false, false, 0, 'Profile not found.'::text;
    return;
  end if;

  if exists (select 1 from public.credit_ledger where idempotency_key = v_idem_key) then
    return query select true, true, v_balance, null::text;
    return;
  end if;

  if v_balance < p_credits_amount then
    return query select false, false, v_balance, format('Insufficient credits. Available: %s Credits.', v_balance);
    return;
  end if;

  insert into public.credit_ledger (
    user_id,
    entry_type,
    amount,
    balance_after,
    description,
    ref_type,
    ref_id,
    idempotency_key
  )
  values (
    p_user_id,
    'payout_hold',
    -p_credits_amount,
    v_balance - p_credits_amount,
    format('Cash-out request (%s, PHP %s net after %s%% fee)', upper(p_payout_method), p_net_amount_php, p_fee_percent),
    'payout',
    p_payout_id::text,
    v_idem_key
  )
  on conflict (idempotency_key) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return query select true, true, v_balance, null::text;
    return;
  end if;

  update public.profiles
  set credits_balance = credits_balance - p_credits_amount,
      updated_at = now()
  where id = p_user_id
  returning credits_balance into v_balance;

  insert into public.payout_requests (
    id,
    user_id,
    user_email,
    user_name,
    credits_amount,
    fee_percent,
    fee_credits,
    net_amount_php,
    payout_method,
    account_name,
    account_number,
    status
  )
  values (
    p_payout_id,
    p_user_id,
    p_user_email,
    p_user_name,
    p_credits_amount,
    p_fee_percent,
    p_fee_credits,
    p_net_amount_php,
    p_payout_method,
    p_account_name,
    p_account_number,
    'pending'
  );

  return query select true, false, v_balance, null::text;
end;
$$;

-- 1b. Atomic payout review & refund on reject
create or replace function public.review_payout_request_atomic(
  p_payout_id uuid,
  p_reviewer_id uuid,
  p_status text,
  p_admin_note text default null
)
returns table(ok boolean, refunded boolean, new_balance integer, error_message text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.payout_requests%rowtype;
  v_idem_key text := 'payout-refund:' || p_payout_id::text;
  v_balance integer := null;
  v_refunded boolean := false;
  v_inserted_id uuid;
begin
  if p_status not in ('approved', 'paid', 'rejected') then
    return query select false, false, null::integer, 'Invalid payout status.'::text;
    return;
  end if;

  select * into v_req
  from public.payout_requests
  where id = p_payout_id
  for update;

  if not found then
    return query select false, false, null::integer, 'Payout request not found.'::text;
    return;
  end if;

  if p_status = 'rejected' and v_req.status <> 'rejected' then
    select credits_balance into v_balance
    from public.profiles
    where id = v_req.user_id
    for update;

    if found then
      insert into public.credit_ledger (
        user_id,
        entry_type,
        amount,
        balance_after,
        description,
        ref_type,
        ref_id,
        idempotency_key
      )
      values (
        v_req.user_id,
        'payout_refund',
        v_req.credits_amount,
        v_balance + v_req.credits_amount,
        'Cash-out rejected and refunded: ' || coalesce(nullif(trim(p_admin_note), ''), 'Cancelled by admin'),
        'payout',
        v_req.id::text,
        v_idem_key
      )
      on conflict (idempotency_key) do nothing
      returning id into v_inserted_id;

      if v_inserted_id is not null then
        update public.profiles
        set credits_balance = credits_balance + v_req.credits_amount,
            updated_at = now()
        where id = v_req.user_id
        returning credits_balance into v_balance;
        v_refunded := true;
      end if;
    end if;
  end if;

  update public.payout_requests
  set status = p_status,
      admin_note = nullif(trim(coalesce(p_admin_note, '')), ''),
      reviewed_by = p_reviewer_id,
      reviewed_at = now()
  where id = p_payout_id;

  return query select true, v_refunded, v_balance, null::text;
end;
$$;

-- 1c. Atomic wallet spend (Treat Shop items)
create or replace function public.wallet_spend_atomic(
  p_user_id uuid,
  p_entry_type text,
  p_cost integer,
  p_description text,
  p_item_id text,
  p_idempotency_key text
)
returns table(ok boolean, duplicate boolean, new_balance integer, error_message text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
  v_inserted_id uuid;
begin
  if p_cost is null or p_cost <= 0 then
    return query select false, false, 0, 'Cost must be positive.'::text;
    return;
  end if;

  select credits_balance into v_balance
  from public.profiles
  where id = p_user_id and is_suspended = false
  for update;

  if not found then
    return query select false, false, 0, 'Profile not found or suspended.'::text;
    return;
  end if;

  if exists (select 1 from public.credit_ledger where idempotency_key = p_idempotency_key) then
    return query select true, true, v_balance, null::text;
    return;
  end if;

  if v_balance < p_cost then
    return query select false, false, v_balance, 'Insufficient Treat Jar credits.'::text;
    return;
  end if;

  insert into public.credit_ledger (
    user_id,
    entry_type,
    amount,
    balance_after,
    description,
    ref_type,
    ref_id,
    idempotency_key
  )
  values (
    p_user_id,
    p_entry_type,
    -p_cost,
    v_balance - p_cost,
    p_description,
    'shop',
    p_item_id,
    p_idempotency_key
  )
  on conflict (idempotency_key) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return query select true, true, v_balance, null::text;
    return;
  end if;

  update public.profiles
  set credits_balance = credits_balance - p_cost,
      updated_at = now()
  where id = p_user_id
  returning credits_balance into v_balance;

  return query select true, false, v_balance, null::text;
end;
$$;

-- 1d. Atomic Community Jar donation
create or replace function public.wallet_donate_atomic(
  p_user_id uuid,
  p_amount integer,
  p_idempotency_key text
)
returns table(ok boolean, duplicate boolean, new_balance integer, error_message text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
  v_inserted_id uuid;
begin
  if p_amount is null or p_amount < 5 or p_amount > 500 then
    return query select false, false, 0, 'Donations must be between 5 and 500 credits.'::text;
    return;
  end if;

  select credits_balance into v_balance
  from public.profiles
  where id = p_user_id and is_suspended = false
  for update;

  if not found then
    return query select false, false, 0, 'Profile not found or suspended.'::text;
    return;
  end if;

  if exists (select 1 from public.credit_ledger where idempotency_key = p_idempotency_key) then
    return query select true, true, v_balance, null::text;
    return;
  end if;

  if v_balance < p_amount then
    return query select false, false, v_balance, 'Insufficient Treat Jar credits.'::text;
    return;
  end if;

  insert into public.credit_ledger (
    user_id,
    entry_type,
    amount,
    balance_after,
    description,
    ref_type,
    ref_id,
    idempotency_key
  )
  values (
    p_user_id,
    'community_donation',
    -p_amount,
    v_balance - p_amount,
    'Donated to Community Jar',
    'community_jar',
    p_user_id::text,
    p_idempotency_key
  )
  on conflict (idempotency_key) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return query select true, true, v_balance, null::text;
    return;
  end if;

  update public.profiles
  set credits_balance = credits_balance - p_amount,
      updated_at = now()
  where id = p_user_id
  returning credits_balance into v_balance;

  return query select true, false, v_balance, null::text;
end;
$$;

-- 1e. Atomic peer tip transfer (deterministic lock order prevents deadlocks)
create or replace function public.wallet_tip_atomic(
  p_sender_id uuid,
  p_recipient_id uuid,
  p_amount integer,
  p_idempotency_key text
)
returns table(ok boolean, duplicate boolean, new_balance integer, error_message text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender_balance integer;
  v_recipient_balance integer;
  v_sent_key text := 'tip_sent:' || p_idempotency_key;
  v_recv_key text := 'tip_recv:' || p_idempotency_key;
  v_inserted_id uuid;
begin
  if p_sender_id is null or p_recipient_id is null then
    return query select false, false, 0, 'Sender and recipient are required.'::text;
    return;
  end if;

  if p_sender_id = p_recipient_id then
    return query select false, false, 0, 'You cannot tip yourself.'::text;
    return;
  end if;

  if p_amount is null or p_amount < 5 or p_amount > 50 then
    return query select false, false, 0, 'Tips must be between 5 and 50 credits.'::text;
    return;
  end if;

  -- Lock both profile rows in deterministic UUID order to avoid deadlocks
  perform 1
  from public.profiles
  where id in (p_sender_id, p_recipient_id)
  order by id asc
  for update;

  select credits_balance into v_sender_balance
  from public.profiles
  where id = p_sender_id and is_suspended = false;

  if not found then
    return query select false, false, 0, 'Sender profile not found or suspended.'::text;
    return;
  end if;

  select credits_balance into v_recipient_balance
  from public.profiles
  where id = p_recipient_id;

  if not found then
    return query select false, false, v_sender_balance, 'Recipient not found.'::text;
    return;
  end if;

  if exists (select 1 from public.credit_ledger where idempotency_key = v_sent_key) then
    return query select true, true, v_sender_balance, null::text;
    return;
  end if;

  if v_sender_balance < p_amount then
    return query select false, false, v_sender_balance, 'Insufficient Treat Jar credits.'::text;
    return;
  end if;

  insert into public.credit_ledger (
    user_id,
    entry_type,
    amount,
    balance_after,
    description,
    ref_type,
    ref_id,
    idempotency_key
  )
  values (
    p_sender_id,
    'tip_sent',
    -p_amount,
    v_sender_balance - p_amount,
    'Tip sent to helper',
    'tip',
    p_recipient_id::text,
    v_sent_key
  )
  on conflict (idempotency_key) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return query select true, true, v_sender_balance, null::text;
    return;
  end if;

  insert into public.credit_ledger (
    user_id,
    entry_type,
    amount,
    balance_after,
    description,
    ref_type,
    ref_id,
    idempotency_key
  )
  values (
    p_recipient_id,
    'tip_received',
    p_amount,
    v_recipient_balance + p_amount,
    'Tip received from peer',
    'tip',
    p_sender_id::text,
    v_recv_key
  )
  on conflict (idempotency_key) do nothing;

  update public.profiles
  set credits_balance = credits_balance - p_amount,
      updated_at = now()
  where id = p_sender_id
  returning credits_balance into v_sender_balance;

  update public.profiles
  set credits_balance = credits_balance + p_amount,
      updated_at = now()
  where id = p_recipient_id;

  return query select true, false, v_sender_balance, null::text;
end;
$$;

-- Restrict execution of all atomic economy RPCs strictly to server-side service_role
revoke execute on function public.create_payout_request_atomic(uuid, uuid, text, text, integer, integer, integer, numeric, text, text, text) from public, anon, authenticated;
grant execute on function public.create_payout_request_atomic(uuid, uuid, text, text, integer, integer, integer, numeric, text, text, text) to service_role;

revoke execute on function public.review_payout_request_atomic(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_payout_request_atomic(uuid, uuid, text, text) to service_role;

revoke execute on function public.wallet_spend_atomic(uuid, text, integer, text, text, text) from public, anon, authenticated;
grant execute on function public.wallet_spend_atomic(uuid, text, integer, text, text, text) to service_role;

revoke execute on function public.wallet_donate_atomic(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.wallet_donate_atomic(uuid, integer, text) to service_role;

revoke execute on function public.wallet_tip_atomic(uuid, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.wallet_tip_atomic(uuid, uuid, integer, text) to service_role;

-- 2. Tighten notifications INSERT RLS policy (remove with check (true))
drop policy if exists "Authenticated users can insert notifications" on public.notifications;
create policy "Users can insert own notifications or admins"
  on public.notifications for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    or public.is_moderator_or_admin()
  );

-- 3. Revoke direct write privileges from authenticated/anon on sensitive tables
revoke insert, update, delete on public.credit_ledger from anon, authenticated;
revoke insert, update, delete on public.audit_logs from anon, authenticated;
revoke insert, update, delete on public.system_settings from anon, authenticated;
revoke insert, update, delete on public.escrow_transactions from anon, authenticated;
