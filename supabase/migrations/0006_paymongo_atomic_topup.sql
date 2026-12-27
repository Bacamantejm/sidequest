-- ============================================================================
-- SideQuest Migration 0006: Atomic PayMongo Top-Up RPC & Idempotency
-- ============================================================================
-- Moves PayMongo webhook crediting out of auth.users.user_metadata into an
-- atomic SECURITY DEFINER Postgres RPC that updates profiles.credits_balance,
-- writes a credit_ledger row, and enforces idempotency via idempotency_key.

-- Ensure credit_ledger exists with the columns used by grant/topup RPCs even if
-- only 0005_wallet_payouts_notifications.sql ran on this database.
create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entry_type text not null,
  amount integer not null,
  balance_after integer not null,
  description text not null default '',
  ref_type text,
  ref_id text,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

alter table public.credit_ledger
  add column if not exists description text not null default '',
  add column if not exists ref_type text,
  add column if not exists ref_id text,
  add column if not exists idempotency_key text;

create unique index if not exists idx_credit_ledger_idempotency_key
  on public.credit_ledger (idempotency_key)
  where idempotency_key is not null;

-- Note: ON CONFLICT (idempotency_key) requires a non-partial unique constraint
-- or index when no predicate is supplied in the INSERT statement.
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

create or replace function public.credit_paymongo_topup(
  p_user_id uuid,
  p_credits integer,
  p_payment_ref text,
  p_package_id text default null
)
returns table(credited boolean, duplicate boolean, new_balance integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref text := trim(coalesce(p_payment_ref, ''));
  v_pkg text := nullif(trim(coalesce(p_package_id, '')), '');
  v_idem_key text;
  v_balance integer;
  v_inserted_id uuid;
begin
  if p_user_id is null then
    raise exception 'Target user ID is required';
  end if;

  if p_credits is null or p_credits <= 0 then
    raise exception 'Credit amount must be positive';
  end if;

  if v_ref = '' then
    raise exception 'Payment reference is required for idempotency';
  end if;

  v_idem_key := 'paymongo:' || v_ref;

  -- Lock target profile row first so balance updates serialize cleanly
  select credits_balance into v_balance
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'Target profile not found';
  end if;

  -- Fast idempotency check for already-processed payment references
  if exists (
    select 1 from public.credit_ledger where idempotency_key = v_idem_key
  ) then
    return query select false, true, v_balance;
    return;
  end if;

  -- Atomically claim the unique idempotency key before modifying balance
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
    'topup_purchase',
    p_credits,
    v_balance + p_credits,
    case
      when v_pkg is not null then format('Treat Jar top-up (%s)', v_pkg)
      else 'Treat Jar top-up'
    end,
    'paymongo',
    v_ref,
    v_idem_key
  )
  on conflict (idempotency_key) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return query select false, true, v_balance;
    return;
  end if;

  update public.profiles
  set credits_balance = credits_balance + p_credits,
      updated_at = now()
  where id = p_user_id
  returning credits_balance into v_balance;

  return query select true, false, v_balance;
end;
$$;

-- Restrict execution strictly to server-side service_role (webhook handler)
revoke execute on function public.credit_paymongo_topup(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.credit_paymongo_topup(uuid, integer, text, text) to service_role;
