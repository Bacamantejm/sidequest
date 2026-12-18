-- ============================================================================
-- SideQuest Migration 0005: Credit Ledger, Helper Payouts, Platform Fee &
-- Real-Time Notifications
-- ============================================================================

-- 1. Platform fee setting on system_settings
alter table public.system_settings
  add column if not exists platform_fee_percent integer not null default 5
  check (platform_fee_percent >= 0 and platform_fee_percent <= 30);

-- 2. Credit Ledger & Daily Check-ins (idempotent with 0002_treat_jar_economy)
create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entry_type text not null,
  amount integer not null,
  balance_after integer not null,
  quest_id uuid references public.quests(id) on delete set null,
  counterparty_id uuid references public.profiles(id) on delete set null,
  note text not null default '',
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_credit_ledger_user_created
  on public.credit_ledger (user_id, created_at desc);

create table if not exists public.daily_checkins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_checkin_date date not null,
  streak_count integer not null default 1,
  streak_freezes integer not null default 0,
  last_refill_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.credit_ledger enable row level security;
alter table public.daily_checkins enable row level security;

drop policy if exists "Users can read own credit ledger" on public.credit_ledger;
create policy "Users can read own credit ledger"
  on public.credit_ledger for select
  to authenticated
  using (auth.uid() = user_id or public.is_moderator_or_admin());

drop policy if exists "Users can read own checkins" on public.daily_checkins;
create policy "Users can read own checkins"
  on public.daily_checkins for select
  to authenticated
  using (auth.uid() = user_id);

-- 3. Helper Cash-Out / Payout Requests
create table if not exists public.payout_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_email text not null,
  user_name text not null,
  credits_amount integer not null check (credits_amount >= 50),
  fee_percent integer not null default 5,
  fee_credits integer not null default 0,
  net_amount_php numeric(10, 2) not null,
  payout_method text not null check (payout_method in ('gcash', 'maya', 'bank')),
  account_name text not null,
  account_number text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'rejected')),
  admin_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_payout_requests_user on public.payout_requests (user_id, created_at desc);
create index if not exists idx_payout_requests_status on public.payout_requests (status, created_at desc);

alter table public.payout_requests enable row level security;

drop policy if exists "Users and admins can read payout requests" on public.payout_requests;
create policy "Users and admins can read payout requests"
  on public.payout_requests for select
  to authenticated
  using (auth.uid() = user_id or public.is_moderator_or_admin());

drop policy if exists "Users can create own payout requests" on public.payout_requests;
create policy "Users can create own payout requests"
  on public.payout_requests for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Admins can update payout requests" on public.payout_requests;
create policy "Admins can update payout requests"
  on public.payout_requests for update
  to authenticated
  using (public.is_moderator_or_admin())
  with check (public.is_moderator_or_admin());

-- 4. Real-Time Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'system' check (kind in ('quest_apply', 'safe_talk', 'help_me_now', 'signup_pending', 'safety_report', 'payout', 'system')),
  title text not null,
  body text not null,
  href text not null default '/',
  actor_name text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users can read own notifications" on public.notifications;
create policy "Users can read own notifications"
  on public.notifications for select
  to authenticated
  using (auth.uid() = user_id or public.is_moderator_or_admin());

drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications"
  on public.notifications for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Authenticated users can insert notifications" on public.notifications;
create policy "Authenticated users can insert notifications"
  on public.notifications for insert
  to authenticated
  with check (true);

-- Enable Realtime on notifications & support_messages
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'support_messages'
  ) then
    alter publication supabase_realtime add table public.support_messages;
  end if;
end $$;

-- 5. Grants
grant all privileges on public.credit_ledger, public.daily_checkins, public.payout_requests, public.notifications to service_role;
grant select, insert, update, delete on public.credit_ledger, public.daily_checkins, public.payout_requests, public.notifications to authenticated;
