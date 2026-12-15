export const QUEST_STATUSES = [
  "open",
  "in_progress",
  "pending_confirmation",
  "completed",
  "cancelled",
  "disputed",
] as const;

export type QuestStatus = (typeof QUEST_STATUSES)[number];

export const QUEST_STATUS_LABELS: Record<QuestStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  pending_confirmation: "Waiting Poster Confirmation",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "Frozen (Safety Review)",
};

export const REWARD_TYPES = [
  "skill_swap",
  "credits",
  "cash_handoff",
  "free_favor",
] as const;

export type RewardType = (typeof REWARD_TYPES)[number];

export const REWARD_TYPE_LABELS: Record<RewardType, string> = {
  skill_swap: "Skill Swap",
  credits: "Treat Jar Credits",
  cash_handoff: "Cash on Handoff (Peer-to-Peer)",
  free_favor: "Free Favor",
};

export const APPLICATION_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const ESCROW_STATUSES = ["held", "released", "refunded", "frozen"] as const;

export type EscrowStatus = (typeof ESCROW_STATUSES)[number];

export const MESSAGE_TYPES = ["text", "system", "safety_alert"] as const;

export type MessageType = (typeof MESSAGE_TYPES)[number];

export const USER_ROLES = ["user", "moderator", "admin"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const REPORT_STATUSES = ["open", "investigating", "resolved", "dismissed"] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const STARTER_CREDITS = 100;
export const MAX_TEAM_UP_HELPERS = 5;

export const PROMISE_DURATION_PRESETS = [
  { minutes: 15, label: "15 mins (Tiny Job)" },
  { minutes: 30, label: "30 mins" },
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours" },
  { minutes: 240, label: "4 hours" },
  { minutes: 1440, label: "24 hours (Flexible)" },
] as const;
