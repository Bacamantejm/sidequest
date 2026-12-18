-- ============================================================================
-- SideQuest Migration 0004: Schema Grants, Super Admin Role & Platform Tables
-- Fixes 403 permission denied on public tables and moves System Settings,
-- Audit Logs, and Support Chat from ephemeral /tmp JSON into PostgreSQL.
-- ============================================================================

-- 1. Schema & table privileges for anon, authenticated, and service_role
grant usage on schema public to anon, authenticated, service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all functions in schema public to service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

grant select on public.profiles, public.quests, public.badges, public.user_badges, public.quest_reviews to anon;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- 2. Allow 'super_admin' in profiles.role check constraint & helper function
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('user', 'moderator', 'admin', 'super_admin'));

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
      and p.role in ('moderator', 'admin', 'super_admin')
      and p.is_suspended = false
  );
$$;

-- Sync existing auth.users into profiles if missing
insert into public.profiles (id, username, display_name, role)
select
  u.id,
  coalesce(nullif(u.raw_user_meta_data->>'username', ''), split_part(u.email, '@', 1)),
  coalesce(nullif(u.raw_user_meta_data->>'display_name', ''), split_part(u.email, '@', 1)),
  case
    when (u.raw_app_meta_data->>'role') in ('user', 'moderator', 'admin', 'super_admin')
      then (u.raw_app_meta_data->>'role')
    else 'user'
  end
from auth.users u
on conflict (id) do update
set
  role = excluded.role,
  updated_at = now();

-- 3. Persistent System Settings (single-row config table)
create table if not exists public.system_settings (
  id integer primary key default 1 check (id = 1),
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'SideQuest is undergoing scheduled maintenance. Please check back shortly.',
  registration_enabled boolean not null default true,
  require_admin_approval boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

insert into public.system_settings (id)
values (1)
on conflict (id) do nothing;

alter table public.system_settings enable row level security;

drop policy if exists "System settings are readable by everyone" on public.system_settings;
create policy "System settings are readable by everyone"
  on public.system_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can update system settings" on public.system_settings;
create policy "Admins can update system settings"
  on public.system_settings for update
  to authenticated
  using (public.is_moderator_or_admin())
  with check (public.is_moderator_or_admin());

-- 4. Persistent Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_email text not null,
  actor_role text not null,
  action text not null,
  target_user_id uuid,
  target_email text,
  details text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

alter table public.audit_logs enable row level security;

drop policy if exists "Admins can read audit logs" on public.audit_logs;
create policy "Admins can read audit logs"
  on public.audit_logs for select
  to authenticated
  using (public.is_moderator_or_admin());

drop policy if exists "Admins can insert audit logs" on public.audit_logs;
create policy "Admins can insert audit logs"
  on public.audit_logs for insert
  to authenticated
  with check (public.is_moderator_or_admin());

-- 5. Persistent Support Chat Threads & Messages
create table if not exists public.support_threads (
  id text primary key,
  user_id uuid not null,
  user_name text not null,
  user_username text not null,
  user_email text not null,
  subject text not null default 'Account & Platform Support',
  status text not null default 'open' check (status in ('open', 'resolved')),
  unread_by_admin boolean not null default true,
  unread_by_user boolean not null default false,
  archived boolean not null default false,
  muted boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_threads_updated_at on public.support_threads (updated_at desc);

create table if not exists public.support_messages (
  id text primary key,
  thread_id text not null references public.support_threads(id) on delete cascade,
  sender_id uuid not null,
  sender_name text not null,
  sender_role text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_support_messages_thread_id on public.support_messages (thread_id, created_at asc);

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists "Users and admins can read their support threads" on public.support_threads;
create policy "Users and admins can read their support threads"
  on public.support_threads for select
  to authenticated
  using (auth.uid() = user_id or public.is_moderator_or_admin());

drop policy if exists "Users and admins can write support threads" on public.support_threads;
create policy "Users and admins can write support threads"
  on public.support_threads for all
  to authenticated
  using (auth.uid() = user_id or public.is_moderator_or_admin())
  with check (auth.uid() = user_id or public.is_moderator_or_admin());

drop policy if exists "Users and admins can read support messages" on public.support_messages;
create policy "Users and admins can read support messages"
  on public.support_messages for select
  to authenticated
  using (
    exists (
      select 1 from public.support_threads t
      where t.id = thread_id
        and (t.user_id = auth.uid() or public.is_moderator_or_admin())
    )
  );

drop policy if exists "Users and admins can insert support messages" on public.support_messages;
create policy "Users and admins can insert support messages"
  on public.support_messages for insert
  to authenticated
  with check (
    exists (
      select 1 from public.support_threads t
      where t.id = thread_id
        and (t.user_id = auth.uid() or public.is_moderator_or_admin())
    )
  );

-- Re-grant on newly created tables
grant all privileges on public.system_settings, public.audit_logs, public.support_threads, public.support_messages to service_role;
grant select, insert, update, delete on public.system_settings, public.audit_logs, public.support_threads, public.support_messages to authenticated;
grant select on public.system_settings to anon;
