-- ============================================================================
-- SideQuest Migration 0003:
--   1. Revoke anon/public EXECUTE on SECURITY DEFINER & trigger functions
--   2. Optimize RLS policies with (select auth.uid()) (auth_rls_initplan)
--   3. Add covering indexes for all foreign keys
-- ============================================================================

-- 1. Harden SECURITY DEFINER permissions
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.award_sticker_review_xp() from public, anon, authenticated;

revoke execute on function public.create_quest_with_escrow(text, text, text, text, integer, text, integer, integer, boolean) from public, anon;
grant execute on function public.create_quest_with_escrow(text, text, text, text, integer, text, integer, integer, boolean) to authenticated;

revoke execute on function public.accept_quest_applicant(uuid) from public, anon;
grant execute on function public.accept_quest_applicant(uuid) to authenticated;

revoke execute on function public.mark_quest_done_by_helper(uuid) from public, anon;
grant execute on function public.mark_quest_done_by_helper(uuid) to authenticated;

revoke execute on function public.confirm_quest_completion(uuid) from public, anon;
grant execute on function public.confirm_quest_completion(uuid) to authenticated;

revoke execute on function public.cancel_quest_and_refund(uuid) from public, anon;
grant execute on function public.cancel_quest_and_refund(uuid) to authenticated;

revoke execute on function public.trigger_help_me_now(uuid, uuid, uuid, text, text, text) from public, anon;
grant execute on function public.trigger_help_me_now(uuid, uuid, uuid, text, text, text) to authenticated;

revoke execute on function public.resolve_safety_report(uuid, text, text) from public, anon;
grant execute on function public.resolve_safety_report(uuid, text, text) to authenticated;

revoke execute on function public.confirm_campus_otp(text, text) from public, anon;
grant execute on function public.confirm_campus_otp(text, text) to authenticated;

-- Convert leaderboard to SECURITY INVOKER (all underlying tables allow public SELECT for non-campus quests)
alter function public.get_weekly_neighbor_leaderboard(integer) security invoker;

-- 2. Recreate RLS policies using (select auth.uid()) and explicit TO authenticated where appropriate
drop policy if exists "Users can update own safe profile fields" on public.profiles;
create policy "Users can update own safe profile fields"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select role from public.profiles where id = (select auth.uid()))
    and credits_balance = (select credits_balance from public.profiles where id = (select auth.uid()))
    and xp = (select xp from public.profiles where id = (select auth.uid()))
    and level = (select level from public.profiles where id = (select auth.uid()))
    and is_suspended = (select is_suspended from public.profiles where id = (select auth.uid()))
  );

drop policy if exists "Quests visible respecting campus-only filter" on public.quests;
create policy "Quests visible respecting campus-only filter"
  on public.quests for select
  using (
    is_campus_only = false
    or poster_id = (select auth.uid())
    or public.is_campus_verified_user()
    or public.is_moderator_or_admin()
  );

drop policy if exists "Authenticated non-suspended users can post quests" on public.quests;
create policy "Authenticated non-suspended users can post quests"
  on public.quests for insert
  to authenticated
  with check (
    (select auth.uid()) = poster_id
    and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_suspended = false
    )
  );

drop policy if exists "Posters can edit open quests" on public.quests;
create policy "Posters can edit open quests"
  on public.quests for update
  to authenticated
  using ((select auth.uid()) = poster_id and status = 'open')
  with check ((select auth.uid()) = poster_id);

drop policy if exists "Applications visible to applicant, quest poster, and mods" on public.quest_applications;
create policy "Applications visible to applicant, quest poster, and mods"
  on public.quest_applications for select
  to authenticated
  using (
    applicant_id = (select auth.uid())
    or exists (select 1 from public.quests q where q.id = quest_id and q.poster_id = (select auth.uid()))
    or public.is_moderator_or_admin()
  );

drop policy if exists "Eligible users can apply to open quests" on public.quest_applications;
create policy "Eligible users can apply to open quests"
  on public.quest_applications for insert
  to authenticated
  with check (
    (select auth.uid()) = applicant_id
    and exists (
      select 1
      from public.quests q
      join public.profiles p on p.id = (select auth.uid())
      where q.id = quest_id
        and q.status = 'open'
        and q.poster_id <> (select auth.uid())
        and p.is_suspended = false
        and (q.is_campus_only = false or p.is_campus_verified = true)
    )
  );

drop policy if exists "Applicants can withdraw own pending application" on public.quest_applications;
create policy "Applicants can withdraw own pending application"
  on public.quest_applications for update
  to authenticated
  using ((select auth.uid()) = applicant_id and status = 'pending')
  with check ((select auth.uid()) = applicant_id and status = 'withdrawn');

drop policy if exists "Participants visible to quest viewers" on public.quest_participants;
create policy "Participants visible to quest viewers"
  on public.quest_participants for select
  to authenticated
  using (
    helper_id = (select auth.uid())
    or exists (select 1 from public.quests q where q.id = quest_id and q.poster_id = (select auth.uid()))
    or public.is_quest_member(quest_id)
    or public.is_moderator_or_admin()
  );

drop policy if exists "Messages visible only to poster, accepted helpers, or moderators" on public.quest_messages;
create policy "Messages visible only to poster, accepted helpers, or moderators"
  on public.quest_messages for select
  to authenticated
  using (
    public.is_quest_member(quest_id)
    or public.is_moderator_or_admin()
  );

drop policy if exists "Messages insertable only by poster or accepted helpers" on public.quest_messages;
create policy "Messages insertable only by poster or accepted helpers"
  on public.quest_messages for insert
  to authenticated
  with check (
    (select auth.uid()) = sender_id
    and public.is_quest_member(quest_id)
    and exists (
      select 1 from public.quests q
      where q.id = quest_id
        and q.status in ('in_progress', 'pending_confirmation', 'disputed')
    )
  );

drop policy if exists "Escrow visible to payer, payee, or moderators" on public.escrow_transactions;
create policy "Escrow visible to payer, payee, or moderators"
  on public.escrow_transactions for select
  to authenticated
  using (
    payer_id = (select auth.uid())
    or payee_id = (select auth.uid())
    or public.is_moderator_or_admin()
  );

drop policy if exists "Quest members can review each other after completion" on public.quest_reviews;
create policy "Quest members can review each other after completion"
  on public.quest_reviews for insert
  to authenticated
  with check (
    (select auth.uid()) = reviewer_id
    and reviewer_id <> reviewee_id
    and exists (
      select 1 from public.quests q
      where q.id = quest_id and q.status = 'completed'
    )
    and public.is_quest_member(quest_id)
  );

drop policy if exists "Safety reports visible only to reporter and moderators" on public.safety_reports;
create policy "Safety reports visible only to reporter and moderators"
  on public.safety_reports for select
  to authenticated
  using (
    reporter_id = (select auth.uid())
    or public.is_moderator_or_admin()
  );

drop policy if exists "Authenticated users can submit safety reports" on public.safety_reports;
create policy "Authenticated users can submit safety reports"
  on public.safety_reports for insert
  to authenticated
  with check ((select auth.uid()) = reporter_id);

-- 3. Covering indexes for foreign keys
create index if not exists idx_escrow_payer on public.escrow_transactions (payer_id);
create index if not exists idx_escrow_payee on public.escrow_transactions (payee_id);
create index if not exists idx_quest_applications_applicant on public.quest_applications (applicant_id);
create index if not exists idx_quest_messages_sender on public.quest_messages (sender_id);
create index if not exists idx_quest_reviews_reviewer on public.quest_reviews (reviewer_id);
create index if not exists idx_quest_reviews_reviewee on public.quest_reviews (reviewee_id);
create index if not exists idx_safety_reports_reporter on public.safety_reports (reporter_id);
create index if not exists idx_safety_reports_reported_user on public.safety_reports (reported_user_id);
create index if not exists idx_safety_reports_quest on public.safety_reports (quest_id);
create index if not exists idx_safety_reports_message on public.safety_reports (message_id);
create index if not exists idx_user_badges_badge on public.user_badges (badge_id);
