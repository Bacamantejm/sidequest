-- ============================================================================
-- SideQuest Seed Data (Badges)
-- ============================================================================

insert into public.badges (id, name, description, icon, criteria_key)
values
  ('campus_verified', 'Campus Verified', 'Verified school or university email (.edu / .edu.ph) holder.', '🎓', 'verified_school_email'),
  ('fast_helper', 'Fast Helper', 'Completed 5+ Tiny 15-Minute Jobs on time.', '⚡', 'tiny_15min_jobs_5'),
  ('game_wizard', 'Game Wizard', 'Completed 5+ Game Buddies quests with happy posters.', '🧙', 'game_buddies_5'),
  ('super_kind_friend', 'Super Kind Friend', 'Completed 3+ Help-a-Friend Wall community favors.', '💛', 'help_a_friend_wall_3'),
  ('team_player', 'Team Player', 'Completed 3+ multi-helper Team-Up Quests.', '🤝', 'team_up_3'),
  ('neighbor_hero', 'Neighbor Hero', 'Reached Top 3 on the weekly Neighbor Hero Leaderboard.', '👑', 'weekly_top_3')
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  icon = excluded.icon,
  criteria_key = excluded.criteria_key;
