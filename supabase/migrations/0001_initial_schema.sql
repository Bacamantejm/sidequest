-- ============================================================================
-- SideQuest Initial Schema, RLS Policies, Triggers & Atomic Escrow RPCs
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Helper Utility Functions
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.calculate_level_from_xp(p_xp integer)
returns integer
language plpgsql
immutable
as $$
declare
  v_level integer := 1;
  v_safe_xp integer := greatest(0, coalesce(p_xp, 0));
begin
  while v_safe_xp >= (50 * v_level * (v_level + 1)) loop
    v_level := v_level + 1;
  end loop;
  return v_level;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

-- 2.1 Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null,
  display_name text not null,
  avatar_url text,
  bio text not null default '',
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  is_campus_verified boolean not null default false,
  campus_name text,
  school_email text,
  credits_balance integer not null default 100 check (credits_balance >= 0),
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  quests_completed_count integer not null default 0 check (quests_completed_count >= 0),
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2.2 Quests
create table if not exists public.quests (
  id uuid primary key default gen_random_uuid(),
  poster_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 5 and 100),
  description text not null check (char_length(description) between 15 and 1500),
  category text not null check (
    category in (
      'game_buddies',
      'homework_helpers',
      'fix_it_everyday',
      'art_music_craft',
      'tech_computer',
      'tiny_15min_jobs',
      'help_a_friend_wall',
      'silly_random'
    )
  ),
  reward_type text not null check (
    reward_type in ('skill_swap', 'credits', 'cash_handoff', 'free_favor')
  ),
  reward_credits integer not null default 0 check (reward_credits >= 0),
  reward_details text not null default '',
  promised_duration_minutes integer not null check (promised_duration_minutes between 5 and 10080),
  max_helpers integer not null default 1 check (max_helpers between 1 and 5),
  is_campus_only boolean not null default false,
  status text not null default 'open' check (
    status in ('open', 'in_progress', 'pending_confirmation', 'completed', 'cancelled', 'disputed')
  ),
  started_at timestamptz,
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_quests_status_created on public.quests (status, created_at desc);
create index if not exists idx_quests_category on public.quests (category);
create index if not exists idx_quests_poster on public.quests (poster_id);

create trigger quests_updated_at
  before update on public.quests
  for each row execute function public.set_updated_at();

-- 2.3 Quest Applications (Pick-Your-Helper)
create table if not exists public.quest_applications (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.quests (id) on delete cascade,
  applicant_id uuid not null references public.profiles (id) on delete cascade,
  pitch text not null check (char_length(pitch) between 5 and 400),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_at timestamptz not null default now(),
  unique (quest_id, applicant_id)
);

create index if not exists idx_quest_applications_quest on public.quest_applications (quest_id);

-- 2.4 Quest Participants (Accepted Helpers / Team-Up Quests)
create table if not exists public.quest_participants (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.quests (id) on delete cascade,
  helper_id uuid not null references public.profiles (id) on delete cascade,
  helper_marked_done boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (quest_id, helper_id)
);

create index if not exists idx_quest_participants_quest on public.quest_participants (quest_id);
create index if not exists idx_quest_participants_helper on public.quest_participants (helper_id);

-- 2.5 Quest Messages (Safe Talk Box)
create table if not exists public.quest_messages (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.quests (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1000),
  message_type text not null default 'text' check (message_type in ('text', 'system', 'safety_alert')),
  created_at timestamptz not null default now()
);

create index if not exists idx_quest_messages_quest_created on public.quest_messages (quest_id, created_at asc);

-- 2.6 Escrow Transactions (Hold-the-Treat Jar)
create table if not exists public.escrow_transactions (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.quests (id) on delete cascade,
  payer_id uuid not null references public.profiles (id) on delete cascade,
  payee_id uuid references public.profiles (id) on delete set null,
  amount integer not null check (amount > 0),
  status text not null default 'held' check (status in ('held', 'released', 'refunded', 'frozen')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_escrow_quest on public.escrow_transactions (quest_id);

-- 2.7 Quest Reviews & Happy-Helper Stickers
create table if not exists public.quest_reviews (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.quests (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  reviewee_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  sticker text check (
    sticker is null or sticker in ('shiny_star', 'fast_hands', 'big_brain', 'wholesome_vibes', 'mvp_carry')
  ),
  comment text not null default '' check (char_length(comment) <= 400),
  created_at timestamptz not null default now(),
  unique (quest_id, reviewer_id, reviewee_id)
);

-- 2.8 Badges & User Badges
create table if not exists public.badges (
  id text primary key,
  name text not null,
  description text not null,
  icon text not null,
  criteria_key text not null
);

create table if not exists public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge_id text not null references public.badges (id) on delete cascade,
  awarded_at timestamptz not null default now(),
  unique (user_id, badge_id)
);

-- 2.9 Safety Reports (Help-Me-Now)
create table if not exists public.safety_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_user_id uuid references public.profiles (id) on delete set null,
  quest_id uuid references public.quests (id) on delete set null,
  message_id uuid references public.quest_messages (id) on delete set null,
  reason text not null check (
    reason in (
      'harassment_or_rude',
      'scam_or_off_platform_payment',
      'asked_for_passwords_or_private_info',
      'no_show_or_abandoned_quest',
      'inappropriate_content',
      'other'
    )
  ),
  details text not null check (char_length(details) between 10 and 1000),
  evidence_url text,
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'dismissed')),
  moderator_notes text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_safety_reports_status on public.safety_reports (status, created_at desc);

-- ----------------------------------------------------------------------------
-- 3. Auth Signup Trigger (Creates Profile with 100 Starter Credits)
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base_username text;
  v_final_username text;
  v_display_name text;
begin
  v_base_username := regexp_replace(
    lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1), 'adventurer')),
    '[^a-z0-9_]',
    '',
    'g'
  );
  if char_length(v_base_username) < 3 then
    v_base_username := 'adventurer';
  end if;
  v_final_username := left(v_base_username, 18) || '_' || substr(replace(new.id::text, '-', ''), 1, 5);
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    split_part(coalesce(new.email, 'Hero'), '@', 1)
  );

  insert into public.profiles (id, username, display_name, avatar_url, credits_balance)
  values (
    new.id,
    v_final_username,
    v_display_name,
    new.raw_user_meta_data ->> 'avatar_url',
    100
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 4. Access Helper Functions for RLS
-- ----------------------------------------------------------------------------
create or replace function public.is_moderator_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role in ('moderator', 'admin')
      and p.is_suspended = false
  );
$$;

create or replace function public.is_campus_verified_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_campus_verified = true
  );
$$;

create or replace function public.is_quest_member(p_quest_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.quests q where q.id = p_quest_id and q.poster_id = auth.uid()
  ) or exists (
    select 1 from public.quest_participants qp where qp.quest_id = p_quest_id and qp.helper_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 5. Row-Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.quests enable row level security;
alter table public.quest_applications enable row level security;
alter table public.quest_participants enable row level security;
alter table public.quest_messages enable row level security;
alter table public.escrow_transactions enable row level security;
alter table public.quest_reviews enable row level security;
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.safety_reports enable row level security;

-- Profiles
create policy "Profiles are publicly readable"
  on public.profiles for select
  using (true);

create policy "Users can update own safe profile fields"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
    and credits_balance = (select credits_balance from public.profiles where id = auth.uid())
    and xp = (select xp from public.profiles where id = auth.uid())
    and level = (select level from public.profiles where id = auth.uid())
    and is_suspended = (select is_suspended from public.profiles where id = auth.uid())
  );

-- Quests
create policy "Quests visible respecting campus-only filter"
  on public.quests for select
  using (
    is_campus_only = false
    or poster_id = auth.uid()
    or public.is_campus_verified_user()
    or public.is_moderator_or_admin()
  );

create policy "Authenticated non-suspended users can post quests"
  on public.quests for insert
  with check (
    auth.uid() = poster_id
    and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_suspended = false
    )
  );

create policy "Posters can edit open quests"
  on public.quests for update
  using (auth.uid() = poster_id and status = 'open')
  with check (auth.uid() = poster_id);

-- Quest Applications
create policy "Applications visible to applicant, quest poster, and mods"
  on public.quest_applications for select
  using (
    applicant_id = auth.uid()
    or exists (select 1 from public.quests q where q.id = quest_id and q.poster_id = auth.uid())
    or public.is_moderator_or_admin()
  );

create policy "Eligible users can apply to open quests"
  on public.quest_applications for insert
  with check (
    auth.uid() = applicant_id
    and exists (
      select 1
      from public.quests q
      join public.profiles p on p.id = auth.uid()
      where q.id = quest_id
        and q.status = 'open'
        and q.poster_id <> auth.uid()
        and p.is_suspended = false
        and (q.is_campus_only = false or p.is_campus_verified = true)
    )
  );

create policy "Applicants can withdraw own pending application"
  on public.quest_applications for update
  using (auth.uid() = applicant_id and status = 'pending')
  with check (auth.uid() = applicant_id and status = 'withdrawn');

-- Quest Participants
create policy "Participants visible to quest viewers"
  on public.quest_participants for select
  using (
    helper_id = auth.uid()
    or exists (select 1 from public.quests q where q.id = quest_id and q.poster_id = auth.uid())
    or public.is_quest_member(quest_id)
    or public.is_moderator_or_admin()
  );

-- Quest Messages (Safe Talk Box — strictly scoped)
create policy "Messages visible only to poster, accepted helpers, or moderators"
  on public.quest_messages for select
  using (
    public.is_quest_member(quest_id)
    or public.is_moderator_or_admin()
  );

create policy "Messages insertable only by poster or accepted helpers"
  on public.quest_messages for insert
  with check (
    auth.uid() = sender_id
    and public.is_quest_member(quest_id)
    and exists (
      select 1 from public.quests q
      where q.id = quest_id
        and q.status in ('in_progress', 'pending_confirmation', 'disputed')
    )
  );

-- Escrow Transactions (read-only for involved parties & mods; mutated only via RPCs)
create policy "Escrow visible to payer, payee, or moderators"
  on public.escrow_transactions for select
  using (
    payer_id = auth.uid()
    or payee_id = auth.uid()
    or public.is_moderator_or_admin()
  );

-- Reviews & Stickers
create policy "Reviews are publicly readable"
  on public.quest_reviews for select
  using (true);

create policy "Quest members can review each other after completion"
  on public.quest_reviews for insert
  with check (
    auth.uid() = reviewer_id
    and reviewer_id <> reviewee_id
    and exists (
      select 1 from public.quests q
      where q.id = quest_id and q.status = 'completed'
    )
    and public.is_quest_member(quest_id)
  );

-- Badges & User Badges
create policy "Badges are publicly readable"
  on public.badges for select
  using (true);

create policy "User badges are publicly readable"
  on public.user_badges for select
  using (true);

-- Safety Reports (Help-Me-Now — private to reporter & moderators)
create policy "Safety reports visible only to reporter and moderators"
  on public.safety_reports for select
  using (
    reporter_id = auth.uid()
    or public.is_moderator_or_admin()
  );

create policy "Authenticated users can submit safety reports"
  on public.safety_reports for insert
  with check (auth.uid() = reporter_id);

-- ----------------------------------------------------------------------------
-- 6. Atomic Security-Definer RPC Functions (Escrow, Lifecycle, Safety, Badges)
-- ----------------------------------------------------------------------------

-- 6.1 Hold Quest Credits (creates quest + locks credits in Treat Jar atomically)
create or replace function public.create_quest_with_escrow(
  p_title text,
  p_description text,
  p_category text,
  p_reward_type text,
  p_reward_credits integer,
  p_reward_details text,
  p_promised_duration_minutes integer,
  p_max_helpers integer default 1,
  p_is_campus_only boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_balance integer;
  v_quest_id uuid;
  v_credits integer := coalesce(p_reward_credits, 0);
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select credits_balance into v_balance
  from public.profiles
  where id = v_user_id and is_suspended = false
  for update;

  if not found then
    raise exception 'Profile not found or suspended';
  end if;

  if p_reward_type = 'credits' then
    if v_credits < 5 then
      raise exception 'Credit quests must offer at least 5 credits';
    end if;
    if v_balance < v_credits then
      raise exception 'Insufficient Treat Jar credits (balance: %, required: %)', v_balance, v_credits;
    end if;

    update public.profiles
    set credits_balance = credits_balance - v_credits
    where id = v_user_id;
  else
    v_credits := 0;
  end if;

  insert into public.quests (
    poster_id,
    title,
    description,
    category,
    reward_type,
    reward_credits,
    reward_details,
    promised_duration_minutes,
    max_helpers,
    is_campus_only
  )
  values (
    v_user_id,
    trim(p_title),
    trim(p_description),
    p_category,
    p_reward_type,
    v_credits,
    coalesce(trim(p_reward_details), ''),
    p_promised_duration_minutes,
    p_max_helpers,
    p_is_campus_only
  )
  returning id into v_quest_id;

  if p_reward_type = 'credits' and v_credits > 0 then
    insert into public.escrow_transactions (quest_id, payer_id, amount, status)
    values (v_quest_id, v_user_id, v_credits, 'held');
  end if;

  return v_quest_id;
end;
$$;

-- 6.2 Accept Applicant (Pick-Your-Helper + Team-Up Support)
create or replace function public.accept_quest_applicant(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_app public.quest_applications%rowtype;
  v_quest public.quests%rowtype;
  v_current_helpers integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_app
  from public.quest_applications
  where id = p_application_id
  for update;

  if not found or v_app.status <> 'pending' then
    raise exception 'Pending application not found';
  end if;

  select * into v_quest
  from public.quests
  where id = v_app.quest_id
  for update;

  if not found or v_quest.poster_id <> v_user_id then
    raise exception 'Only the quest poster can accept helpers';
  end if;

  if v_quest.status not in ('open', 'in_progress') then
    raise exception 'Quest is no longer accepting helpers';
  end if;

  select count(*) into v_current_helpers
  from public.quest_participants
  where quest_id = v_quest.id;

  if v_current_helpers >= v_quest.max_helpers then
    raise exception 'All helper slots are already filled';
  end if;

  update public.quest_applications
  set status = 'accepted'
  where id = v_app.id;

  insert into public.quest_participants (quest_id, helper_id)
  values (v_quest.id, v_app.applicant_id)
  on conflict (quest_id, helper_id) do nothing;

  v_current_helpers := v_current_helpers + 1;

  if v_quest.status = 'open' then
    update public.quests
    set
      status = 'in_progress',
      started_at = coalesce(started_at, now()),
      due_at = coalesce(due_at, now() + make_interval(mins => v_quest.promised_duration_minutes))
    where id = v_quest.id;
  end if;

  -- Close remaining pending applications if Team-Up slots are now full
  if v_current_helpers >= v_quest.max_helpers then
    update public.quest_applications
    set status = 'rejected'
    where quest_id = v_quest.id and status = 'pending';
  end if;

  insert into public.quest_messages (quest_id, sender_id, content, message_type)
  values (
    v_quest.id,
    v_user_id,
    'Safe Talk Box opened! Remember: never share passwords, OTPs, or private home addresses.',
    'system'
  );
end;
$$;

-- 6.3 Helper Marks Quest Done
create or replace function public.mark_quest_done_by_helper(p_quest_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_quest public.quests%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_quest
  from public.quests
  where id = p_quest_id
  for update;

  if not found or v_quest.status <> 'in_progress' then
    raise exception 'Quest is not in progress';
  end if;

  update public.quest_participants
  set helper_marked_done = true
  where quest_id = p_quest_id and helper_id = v_user_id;

  if not found then
    raise exception 'Only an accepted helper can mark this quest done';
  end if;

  update public.quests
  set status = 'pending_confirmation'
  where id = p_quest_id;

  insert into public.quest_messages (quest_id, sender_id, content, message_type)
  values (
    p_quest_id,
    v_user_id,
    'Helper marked the quest as done! Waiting for poster confirmation to release Treat Jar rewards.',
    'system'
  );
end;
$$;

-- 6.4 Release Escrow (Internal / RPC helper)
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
  v_base integer;
  v_rem integer;
  v_idx integer;
  v_share integer;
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

  v_base := v_escrow.amount / v_count;
  v_rem := v_escrow.amount % v_count;

  for v_idx in 1..v_count loop
    v_share := v_base + case when (v_idx - 1) < v_rem then 1 else 0 end;
    if v_share > 0 then
      update public.profiles
      set credits_balance = credits_balance + v_share
      where id = v_helpers[v_idx];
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

-- 6.5 Refund Escrow (Internal / RPC helper)
create or replace function public.refund_quest_escrow(p_quest_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_escrow public.escrow_transactions%rowtype;
begin
  select * into v_escrow
  from public.escrow_transactions
  where quest_id = p_quest_id and status in ('held', 'frozen')
  for update;

  if not found then
    return;
  end if;

  update public.profiles
  set credits_balance = credits_balance + v_escrow.amount
  where id = v_escrow.payer_id;

  update public.escrow_transactions
  set status = 'refunded', resolved_at = now()
  where id = v_escrow.id;
end;
$$;

-- 6.6 Award Milestone Badges Helper
create or replace function public.evaluate_user_badges(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_tiny_count integer;
  v_game_count integer;
  v_kind_count integer;
  v_team_count integer;
begin
  select * into v_profile from public.profiles where id = p_user_id;
  if not found then return; end if;

  if v_profile.is_campus_verified then
    insert into public.user_badges (user_id, badge_id)
    values (p_user_id, 'campus_verified')
    on conflict (user_id, badge_id) do nothing;
  end if;

  select count(*) into v_tiny_count
  from public.quest_participants qp
  join public.quests q on q.id = qp.quest_id
  where qp.helper_id = p_user_id and q.status = 'completed' and q.category = 'tiny_15min_jobs';

  if v_tiny_count >= 5 then
    insert into public.user_badges (user_id, badge_id)
    values (p_user_id, 'fast_helper')
    on conflict (user_id, badge_id) do nothing;
  end if;

  select count(*) into v_game_count
  from public.quest_participants qp
  join public.quests q on q.id = qp.quest_id
  where qp.helper_id = p_user_id and q.status = 'completed' and q.category = 'game_buddies';

  if v_game_count >= 5 then
    insert into public.user_badges (user_id, badge_id)
    values (p_user_id, 'game_wizard')
    on conflict (user_id, badge_id) do nothing;
  end if;

  select count(*) into v_kind_count
  from public.quest_participants qp
  join public.quests q on q.id = qp.quest_id
  where qp.helper_id = p_user_id and q.status = 'completed' and q.category = 'help_a_friend_wall';

  if v_kind_count >= 3 then
    insert into public.user_badges (user_id, badge_id)
    values (p_user_id, 'super_kind_friend')
    on conflict (user_id, badge_id) do nothing;
  end if;

  select count(*) into v_team_count
  from public.quest_participants qp
  join public.quests q on q.id = qp.quest_id
  where qp.helper_id = p_user_id and q.status = 'completed' and q.max_helpers > 1;

  if v_team_count >= 3 then
    insert into public.user_badges (user_id, badge_id)
    values (p_user_id, 'team_player')
    on conflict (user_id, badge_id) do nothing;
  end if;
end;
$$;

-- 6.7 Poster Confirms Quest Completion ("Yay, the job is finished and happy!")
create or replace function public.confirm_quest_completion(p_quest_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_quest public.quests%rowtype;
  v_xp_gain integer := 25;
  v_helper record;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_quest
  from public.quests
  where id = p_quest_id
  for update;

  if not found or v_quest.poster_id <> v_user_id then
    raise exception 'Only the quest poster can confirm completion';
  end if;

  if v_quest.status not in ('in_progress', 'pending_confirmation') then
    raise exception 'Quest cannot be completed from status %', v_quest.status;
  end if;

  update public.quests
  set status = 'completed', completed_at = now()
  where id = p_quest_id;

  perform public.release_quest_escrow(p_quest_id);

  if v_quest.max_helpers > 1 then
    v_xp_gain := v_xp_gain + 15;
  end if;
  if v_quest.category = 'help_a_friend_wall' then
    v_xp_gain := v_xp_gain + 20;
  end if;

  for v_helper in
    select helper_id from public.quest_participants where quest_id = p_quest_id
  loop
    update public.profiles
    set
      xp = xp + v_xp_gain,
      level = public.calculate_level_from_xp(xp + v_xp_gain),
      quests_completed_count = quests_completed_count + 1
    where id = v_helper.helper_id;

    perform public.evaluate_user_badges(v_helper.helper_id);
  end loop;

  insert into public.quest_messages (quest_id, sender_id, content, message_type)
  values (
    p_quest_id,
    v_user_id,
    'Quest completed! Treat Jar rewards and XP have been awarded.',
    'system'
  );
end;
$$;

-- 6.8 Cancel Quest & Refund Escrow
create or replace function public.cancel_quest_and_refund(p_quest_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_quest public.quests%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_quest
  from public.quests
  where id = p_quest_id
  for update;

  if not found or v_quest.poster_id <> v_user_id then
    raise exception 'Only the quest poster can cancel';
  end if;

  if v_quest.status not in ('open', 'in_progress') then
    raise exception 'Quest cannot be cancelled from status %', v_quest.status;
  end if;

  update public.quests
  set status = 'cancelled'
  where id = p_quest_id;

  update public.quest_applications
  set status = 'rejected'
  where quest_id = p_quest_id and status = 'pending';

  perform public.refund_quest_escrow(p_quest_id);
end;
$$;

-- 6.9 Help-Me-Now Safety Trigger
create or replace function public.trigger_help_me_now(
  p_quest_id uuid,
  p_reported_user_id uuid,
  p_message_id uuid,
  p_reason text,
  p_details text,
  p_evidence_url text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_report_id uuid;
  v_quest public.quests%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.safety_reports (
    reporter_id,
    reported_user_id,
    quest_id,
    message_id,
    reason,
    details,
    evidence_url,
    status
  )
  values (
    v_user_id,
    p_reported_user_id,
    p_quest_id,
    p_message_id,
    p_reason,
    trim(p_details),
    p_evidence_url,
    'open'
  )
  returning id into v_report_id;

  if p_quest_id is not null then
    select * into v_quest
    from public.quests
    where id = p_quest_id
    for update;

    if found and v_quest.status in ('open', 'in_progress', 'pending_confirmation') then
      update public.quests
      set status = 'disputed'
      where id = p_quest_id;

      update public.escrow_transactions
      set status = 'frozen'
      where quest_id = p_quest_id and status = 'held';

      insert into public.quest_messages (quest_id, sender_id, content, message_type)
      values (
        p_quest_id,
        v_user_id,
        'Help-Me-Now activated: This quest and any Treat Jar credits are frozen for safety review.',
        'safety_alert'
      );
    end if;
  end if;

  return v_report_id;
end;
$$;

-- 6.10 Moderator Resolution for Disputed Quests
create or replace function public.resolve_safety_report(
  p_report_id uuid,
  p_escrow_resolution text, -- 'refund' | 'release' | 'dismiss'
  p_moderator_notes text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report public.safety_reports%rowtype;
begin
  if not public.is_moderator_or_admin() then
    raise exception 'Moderator or admin privileges required';
  end if;

  select * into v_report
  from public.safety_reports
  where id = p_report_id
  for update;

  if not found then
    raise exception 'Safety report not found';
  end if;

  if v_report.quest_id is not null then
    if p_escrow_resolution = 'refund' then
      perform public.refund_quest_escrow(v_report.quest_id);
      update public.quests set status = 'cancelled' where id = v_report.quest_id;
    elsif p_escrow_resolution = 'release' then
      perform public.release_quest_escrow(v_report.quest_id);
      update public.quests set status = 'completed', completed_at = now() where id = v_report.quest_id;
    elsif p_escrow_resolution = 'dismiss' then
      update public.escrow_transactions
      set status = 'held'
      where quest_id = v_report.quest_id and status = 'frozen';
      update public.quests set status = 'in_progress' where id = v_report.quest_id and status = 'disputed';
    end if;
  end if;

  update public.safety_reports
  set
    status = case when p_escrow_resolution = 'dismiss' then 'dismissed' else 'resolved' end,
    moderator_notes = p_moderator_notes,
    resolved_at = now()
  where id = p_report_id;
end;
$$;

-- 6.11 Verify Campus Email (updates verified flag & awards Campus Verified badge)
create or replace function public.verify_campus_email(
  p_school_email text,
  p_campus_name text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(trim(p_school_email));
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not (
    v_email like '%.edu'
    or v_email like '%.edu.ph'
    or v_email like '%.ac.uk'
    or v_email like '%.edu.au'
    or v_email like '%.edu.sg'
    or v_email like '%.ac.jp'
  ) then
    raise exception 'Email must belong to an eligible .edu / academic domain';
  end if;

  update public.profiles
  set
    is_campus_verified = true,
    school_email = v_email,
    campus_name = trim(p_campus_name)
  where id = v_user_id;

  perform public.evaluate_user_badges(v_user_id);
end;
$$;

-- 6.12 Weekly Neighbor Hero Leaderboard
create or replace function public.get_weekly_neighbor_leaderboard(p_limit integer default 20)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  is_campus_verified boolean,
  level integer,
  weekly_xp bigint,
  weekly_quests_completed bigint,
  stickers_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with weekly_completions as (
    select
      qp.helper_id,
      count(*) as quests_count,
      sum(
        25
        + case when q.max_helpers > 1 then 15 else 0 end
        + case when q.category = 'help_a_friend_wall' then 20 else 0 end
      ) as base_xp
    from public.quest_participants qp
    join public.quests q on q.id = qp.quest_id
    where q.status = 'completed'
      and q.completed_at >= now() - interval '7 days'
    group by qp.helper_id
  ),
  weekly_stickers as (
    select
      qr.reviewee_id,
      count(*) filter (where qr.sticker is not null) as sticker_count
    from public.quest_reviews qr
    where qr.created_at >= now() - interval '7 days'
    group by qr.reviewee_id
  )
  select
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    p.is_campus_verified,
    p.level,
    coalesce(wc.base_xp, 0) + coalesce(ws.sticker_count, 0) * 10 as weekly_xp,
    coalesce(wc.quests_count, 0) as weekly_quests_completed,
    coalesce(ws.sticker_count, 0) as stickers_count
  from public.profiles p
  left join weekly_completions wc on wc.helper_id = p.id
  left join weekly_stickers ws on ws.reviewee_id = p.id
  where p.is_suspended = false
  order by weekly_xp desc, p.xp desc
  limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;

-- ----------------------------------------------------------------------------
-- 7. Realtime Publication
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.quest_messages;
    alter publication supabase_realtime add table public.quests;
  end if;
exception
  when duplicate_object then null;
end;
$$;
