-- ============================================================================
-- SideQuest Migration 0002: Treat Jar Credits Economy & Ledger
-- ============================================================================
-- Keeps 100-credit signup bonus, adds append-only credit_ledger, daily
-- check-ins + 7-day streak, 5% platform fee on escrow release, tips, and
-- daily/weekly system-reward caps.

create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entry_type text not null,
  amount integer not null,
  balance_after integer not null check (balance_after >= 0),
  description text not null default '',
  ref_type text,
  ref_id text,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_credit_ledger_user_created
  on public.credit_ledger(user_id, created_at desc);

alter table public.credit_ledger enable row level security;

drop policy if exists "Users read own credit ledger" on public.credit_ledger;
create policy "Users read own credit ledger"
  on public.credit_ledger for select
  using (auth.uid() = user_id or public.is_moderator_or_admin());

create table if not exists public.daily_checkins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_checkin_date date not null,
  streak_count integer not null default 1 check (streak_count >= 1),
  streak_freezes integer not null default 0 check (streak_freezes >= 0 and streak_freezes <= 2),
  last_refill_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.daily_checkins enable row level security;

drop policy if exists "Users read own checkins" on public.daily_checkins;
create policy "Users read own checkins"
  on public.daily_checkins for select
  using (auth.uid() = user_id);

-- Internal atomic credit grant (enforces idempotency + optional daily/weekly system caps)
create or replace function public.grant_credits(
  p_user_id uuid,
  p_entry_type text,
  p_amount integer,
  p_description text,
  p_idempotency_key text,
  p_ref_type text default null,
  p_ref_id text default null,
  p_enforce_caps boolean default true
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
  v_daily integer;
  v_weekly integer;
  v_grant integer := p_amount;
begin
  if p_amount <= 0 then
    raise exception 'Grant amount must be positive';
  end if;

  if exists (select 1 from public.credit_ledger where idempotency_key = p_idempotency_key) then
    select credits_balance into v_balance from public.profiles where id = p_user_id;
    return coalesce(v_balance, 0);
  end if;

  select credits_balance into v_balance
  from public.profiles
  where id = p_user_id and is_suspended = false
  for update;

  if not found then
    raise exception 'Profile not found or suspended';
  end if;

  if p_enforce_caps then
    select
      coalesce(sum(amount) filter (where created_at >= now() - interval '1 day'), 0),
      coalesce(sum(amount) filter (where created_at >= now() - interval '7 days'), 0)
    into v_daily, v_weekly
    from public.credit_ledger
    where user_id = p_user_id
      and amount > 0
      and entry_type in (
        'daily_checkin', 'streak_bonus', 'kindness_bonus',
        'sticker_bonus', 'level_bonus', 'badge_bonus'
      );

    v_grant := least(v_grant, greatest(0, 30 - v_daily), greatest(0, 120 - v_weekly));
    if v_grant <= 0 then
      raise exception 'Daily or weekly system reward cap reached';
    end if;
  end if;

  update public.profiles
  set credits_balance = credits_balance + v_grant
  where id = p_user_id
  returning credits_balance into v_balance;

  insert into public.credit_ledger (
    user_id, entry_type, amount, balance_after, description, ref_type, ref_id, idempotency_key
  )
  values (
    p_user_id, p_entry_type, v_grant, v_balance, p_description, p_ref_type, p_ref_id, p_idempotency_key
  );

  return v_balance;
end;
$$;

-- Daily check-in RPC (Asia/Manila calendar day)
create or replace function public.claim_daily_checkin()
returns table(awarded integer, streak_count integer, new_balance integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Manila')::date;
  v_rec public.daily_checkins%rowtype;
  v_next_streak integer := 1;
  v_freezes integer := 0;
  v_bal integer;
  v_total integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_rec
  from public.daily_checkins
  where user_id = v_user_id
  for update;

  if found then
    if v_rec.last_checkin_date = v_today then
      raise exception 'You already claimed today''s check-in';
    end if;
    v_freezes := v_rec.streak_freezes;
    if v_rec.last_checkin_date = (v_today - 1) then
      v_next_streak := v_rec.streak_count + 1;
    elsif v_freezes > 0 and v_rec.streak_count > 0 then
      v_freezes := v_freezes - 1;
      v_next_streak := v_rec.streak_count + 1;
    end if;
  end if;

  insert into public.daily_checkins (user_id, last_checkin_date, streak_count, streak_freezes)
  values (v_user_id, v_today, v_next_streak, v_freezes)
  on conflict (user_id) do update
  set last_checkin_date = excluded.last_checkin_date,
      streak_count = excluded.streak_count,
      streak_freezes = excluded.streak_freezes,
      updated_at = now();

  v_bal := public.grant_credits(
    v_user_id,
    'daily_checkin',
    2,
    format('Daily check-in (Day %s)', v_next_streak),
    format('checkin:%s:%s', v_user_id, v_today),
    'checkin',
    v_today::text,
    true
  );
  v_total := 2;

  if mod(v_next_streak, 7) = 0 then
    v_bal := public.grant_credits(
      v_user_id,
      'streak_bonus',
      10,
      format('7-day check-in streak bonus (Day %s)', v_next_streak),
      format('streak:%s:%s', v_user_id, v_today),
      'checkin',
      v_today::text,
      true
    );
    v_total := v_total + 10;
  end if;

  return query select v_total, v_next_streak, v_bal;
end;
$$;

-- Tip helper RPC (5-50 credits, 100% pass-through)
create or replace function public.tip_helper(p_recipient_id uuid, p_amount integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender_id uuid := auth.uid();
  v_sender_balance integer;
  v_recipient_balance integer;
  v_tx_id uuid := gen_random_uuid();
begin
  if v_sender_id is null then
    raise exception 'Authentication required';
  end if;
  if v_sender_id = p_recipient_id then
    raise exception 'You cannot tip yourself';
  end if;
  if p_amount < 5 or p_amount > 50 then
    raise exception 'Tips must be between 5 and 50 credits';
  end if;

  select credits_balance into v_sender_balance
  from public.profiles
  where id = v_sender_id and is_suspended = false
  for update;

  if not found or v_sender_balance < p_amount then
    raise exception 'Insufficient Treat Jar credits';
  end if;

  update public.profiles
  set credits_balance = credits_balance - p_amount
  where id = v_sender_id
  returning credits_balance into v_sender_balance;

  update public.profiles
  set credits_balance = credits_balance + p_amount
  where id = p_recipient_id
  returning credits_balance into v_recipient_balance;

  if not found then
    raise exception 'Recipient not found';
  end if;

  insert into public.credit_ledger (
    user_id, entry_type, amount, balance_after, description, ref_type, ref_id, idempotency_key
  ) values (
    v_sender_id, 'tip_sent', -p_amount, v_sender_balance, 'Tip sent to helper', 'tip', p_recipient_id::text, 'tip_sent:' || v_tx_id
  ), (
    p_recipient_id, 'tip_received', p_amount, v_recipient_balance, 'Tip received from peer', 'tip', v_sender_id::text, 'tip_recv:' || v_tx_id
  );

  return v_sender_balance;
end;
$$;

-- Update release_quest_escrow to apply 5% platform fee (rounded up, min 1) + write ledger entries
create or replace function public.release_quest_escrow(p_quest_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_escrow public.escrow_transactions%rowtype;
  v_helpers uuid[];
  v_count integer;
  v_fee integer;
  v_net integer;
  v_base integer;
  v_rem integer;
  v_idx integer;
  v_share integer;
  v_helper_bal integer;
begin
  select * into v_escrow
  from public.escrow_transactions
  where quest_id = p_quest_id and status in ('held', 'frozen')
  for update;

  if not found then
    return;
  end if;

  select array_agg(helper_id order by joined_at asc) into v_helpers
  from public.quest_participants
  where quest_id = p_quest_id;

  v_count := coalesce(array_length(v_helpers, 1), 0);
  if v_count = 0 then
    raise exception 'Cannot release escrow without accepted helpers';
  end if;

  v_fee := greatest(1, ceil(v_escrow.amount * 0.05)::integer);
  v_net := greatest(0, v_escrow.amount - v_fee);
  v_base := v_net / v_count;
  v_rem := v_net % v_count;

  for v_idx in 1..v_count loop
    v_share := v_base + case when (v_idx - 1) < v_rem then 1 else 0 end;
    if v_share > 0 then
      update public.profiles
      set credits_balance = credits_balance + v_share
      where id = v_helpers[v_idx]
      returning credits_balance into v_helper_bal;

      insert into public.credit_ledger (
        user_id, entry_type, amount, balance_after, description, ref_type, ref_id, idempotency_key
      ) values (
        v_helpers[v_idx],
        'escrow_payout',
        v_share,
        v_helper_bal,
        format('Quest payout (after 5%% platform fee of %s)', v_fee),
        'quest',
        p_quest_id::text,
        format('payout:%s:%s', p_quest_id, v_helpers[v_idx])
      ) on conflict (idempotency_key) do nothing;
    end if;
  end loop;

  update public.escrow_transactions
  set
    status = 'released',
    payee_id = v_helpers[1],
    resolved_at = now()
  where id = v_escrow.id;
end;
$$;
