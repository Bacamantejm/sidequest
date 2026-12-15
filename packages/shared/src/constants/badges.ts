export const BADGE_IDS = [
  "campus_verified",
  "fast_helper",
  "game_wizard",
  "super_kind_friend",
  "team_player",
  "neighbor_hero",
] as const;

export type BadgeId = (typeof BADGE_IDS)[number];

export interface BadgeDefinition {
  id: BadgeId;
  name: string;
  description: string;
  icon: string;
  criteriaKey: string;
}

export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  {
    id: "campus_verified",
    name: "Campus Verified",
    description: "Verified school or university email (.edu / .edu.ph) holder.",
    icon: "🎓",
    criteriaKey: "verified_school_email",
  },
  {
    id: "fast_helper",
    name: "Fast Helper",
    description: "Completed 5+ Tiny 15-Minute Jobs on time.",
    icon: "⚡",
    criteriaKey: "tiny_15min_jobs_5",
  },
  {
    id: "game_wizard",
    name: "Game Wizard",
    description: "Completed 5+ Game Buddies quests with happy posters.",
    icon: "🧙",
    criteriaKey: "game_buddies_5",
  },
  {
    id: "super_kind_friend",
    name: "Super Kind Friend",
    description: "Completed 3+ Help-a-Friend Wall community favors.",
    icon: "💛",
    criteriaKey: "help_a_friend_wall_3",
  },
  {
    id: "team_player",
    name: "Team Player",
    description: "Completed 3+ multi-helper Team-Up Quests.",
    icon: "🤝",
    criteriaKey: "team_up_3",
  },
  {
    id: "neighbor_hero",
    name: "Neighbor Hero",
    description: "Reached Top 3 on the weekly Neighbor Hero Leaderboard.",
    icon: "👑",
    criteriaKey: "weekly_top_3",
  },
] as const;

export const STICKER_IDS = [
  "shiny_star",
  "fast_hands",
  "big_brain",
  "wholesome_vibes",
  "mvp_carry",
] as const;

export type StickerId = (typeof STICKER_IDS)[number];

export interface StickerMeta {
  id: StickerId;
  label: string;
  emoji: string;
  description: string;
}

export const HAPPY_HELPER_STICKERS: readonly StickerMeta[] = [
  {
    id: "shiny_star",
    label: "Shiny Star",
    emoji: "🌟",
    description: "Super reliable and kind!",
  },
  {
    id: "fast_hands",
    label: "Fast Hands",
    emoji: "⚡",
    description: "Finished ahead of the Promise Timer!",
  },
  {
    id: "big_brain",
    label: "Big Brain",
    emoji: "🧠",
    description: "Explained things clearly and smartly.",
  },
  {
    id: "wholesome_vibes",
    label: "Wholesome Vibes",
    emoji: "🫶",
    description: "Made the whole quest fun and welcoming.",
  },
  {
    id: "mvp_carry",
    label: "MVP Carry",
    emoji: "🏆",
    description: "Absolute clutch teammate!",
  },
] as const;

export const SAFETY_REPORT_REASONS = [
  "harassment_or_rude",
  "scam_or_off_platform_payment",
  "asked_for_passwords_or_private_info",
  "no_show_or_abandoned_quest",
  "inappropriate_content",
  "other",
] as const;

export type SafetyReportReason = (typeof SAFETY_REPORT_REASONS)[number];

export const SAFETY_REPORT_REASON_LABELS: Record<SafetyReportReason, string> = {
  harassment_or_rude: "Rude, mean, or harassing behavior",
  scam_or_off_platform_payment: "Suspicious scam or risky off-app demand",
  asked_for_passwords_or_private_info: "Asked for passwords, OTPs, or home address",
  no_show_or_abandoned_quest: "Helper/poster disappeared after starting",
  inappropriate_content: "Unsafe or inappropriate quest/message",
  other: "Other safety concern",
};
