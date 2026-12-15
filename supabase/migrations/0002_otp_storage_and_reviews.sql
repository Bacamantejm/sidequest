-- ============================================================================
-- SideQuest Migration 0002:
--   1. Search-path & internal RPC hardening
--   2. Sticker Review Bonus XP Trigger (+10 XP)
--   3. Campus Email OTP Verification Table & RPC
--   4. Supabase Storage Buckets (avatars, safety-evidence) & RLS
-- ============================================================================

-- 1. Harden function search_path and revoke direct client access to internal helpers
alter function public.set_updated_at() set search_path = public;
alter function public.calculate_level_from_xp(integer) set search_path = public;

revoke execute on function public.release_quest_escrow(uuid) from public, anon, authenticated;
revoke execute on function public.refund_quest_escrow(uuid) from public, anon, authenticated;
revoke execute on function public.evaluate_user_badges(uuid) from public, anon, authenticated;

-- 2. Award +10 bonus XP when a helper receives a Happy-Helper Sticker review
create or replace function public.award_sticker_review_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.sticker is not null then
    update public.profiles
    set
      xp = xp + 10,
      level = public.calculate_level_from_xp(xp + 10)
    where id = new.reviewee_id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_quest_review_sticker_xp on public.quest_reviews;
create trigger on_quest_review_sticker_xp
  after insert on public.quest_reviews
  for each row execute function public.award_sticker_review_xp();

-- 3. Campus Email OTP Verification
create table if not exists public.campus_verification_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  school_email text not null,
  campus_name text not null,
  code_hash text not null,
  attempts integer not null default 0 check (attempts >= 0),
  expires_at timestamptz not null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_campus_otp_user_email
  on public.campus_verification_codes (user_id, school_email, created_at desc);

alter table public.campus_verification_codes enable row level security;
-- No client SELECT/INSERT/UPDATE policies: accessed strictly via Edge Function + confirm_campus_otp RPC.

create or replace function public.confirm_campus_otp(
  p_school_email text,
  p_code text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(trim(p_school_email));
  v_code_hash text;
  v_record public.campus_verification_codes%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_record
  from public.campus_verification_codes
  where user_id = v_user_id
    and school_email = v_email
    and verified_at is null
  order by created_at desc
  limit 1
  for update;

  if not found then
    raise exception 'No pending verification code found for this email';
  end if;

  if v_record.expires_at < now() then
    raise exception 'Verification code has expired. Please request a new one.';
  end if;

  if v_record.attempts >= 5 then
    raise exception 'Too many failed attempts. Please request a new code.';
  end if;

  v_code_hash := encode(digest(trim(p_code), 'sha256'), 'hex');

  if v_code_hash <> v_record.code_hash then
    update public.campus_verification_codes
    set attempts = attempts + 1
    where id = v_record.id;
    raise exception 'Incorrect verification code';
  end if;

  update public.campus_verification_codes
  set verified_at = now()
  where id = v_record.id;

  update public.profiles
  set
    is_campus_verified = true,
    school_email = v_record.school_email,
    campus_name = v_record.campus_name
  where id = v_user_id;

  perform public.evaluate_user_badges(v_user_id);

  return true;
end;
$$;

-- Revoke unverified direct campus verification shortcut in favor of OTP confirmation
revoke execute on function public.verify_campus_email(text, text) from public, anon, authenticated;

-- 4. Supabase Storage Buckets & RLS Policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('safety-evidence', 'safety-evidence', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Avatars: public read, owner insert/select/update/delete (upsert requires INSERT + SELECT + UPDATE)
drop policy if exists "Avatar images are publicly accessible" on storage.objects;
create policy "Avatar images are publicly accessible"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "Users can upload own avatar" on storage.objects;
create policy "Users can upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "Users can update own avatar" on storage.objects;
create policy "Users can update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "Users can delete own avatar" on storage.objects;
create policy "Users can delete own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- Safety evidence: private to uploader and moderators/admins
drop policy if exists "Users can upload safety evidence" on storage.objects;
create policy "Users can upload safety evidence"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'safety-evidence'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "Reporter and moderators can view safety evidence" on storage.objects;
create policy "Reporter and moderators can view safety evidence"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'safety-evidence'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or public.is_moderator_or_admin()
    )
  );
