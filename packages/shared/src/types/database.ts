import type { BadgeId, SafetyReportReason, StickerId } from "../constants/badges";
import type { QuestCategoryId } from "../constants/categories";
import type {
  ApplicationStatus,
  EscrowStatus,
  MessageType,
  QuestStatus,
  ReportStatus,
  RewardType,
  UserRole,
} from "../constants/quest";

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  role: UserRole;
  is_campus_verified: boolean;
  campus_name: string | null;
  school_email: string | null;
  credits_balance: number;
  xp: number;
  level: number;
  quests_completed_count: number;
  is_suspended: boolean;
  created_at: string;
  updated_at: string;
}

export interface Quest {
  id: string;
  poster_id: string;
  title: string;
  description: string;
  category: QuestCategoryId;
  reward_type: RewardType;
  reward_credits: number;
  reward_details: string;
  promised_duration_minutes: number;
  max_helpers: number;
  is_campus_only: boolean;
  status: QuestStatus;
  started_at: string | null;
  due_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  poster?: Pick<
    Profile,
    "id" | "username" | "display_name" | "avatar_url" | "is_campus_verified" | "level"
  >;
}

export interface QuestApplication {
  id: string;
  quest_id: string;
  applicant_id: string;
  pitch: string;
  status: ApplicationStatus;
  created_at: string;
  applicant?: Pick<
    Profile,
    | "id"
    | "username"
    | "display_name"
    | "avatar_url"
    | "is_campus_verified"
    | "level"
    | "xp"
    | "quests_completed_count"
  >;
}

export interface QuestParticipant {
  id: string;
  quest_id: string;
  helper_id: string;
  helper_marked_done: boolean;
  joined_at: string;
  helper?: Pick<
    Profile,
    "id" | "username" | "display_name" | "avatar_url" | "is_campus_verified" | "level"
  >;
}

export interface QuestMessage {
  id: string;
  quest_id: string;
  sender_id: string;
  content: string;
  message_type: MessageType;
  created_at: string;
  sender?: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
}

export interface EscrowTransaction {
  id: string;
  quest_id: string;
  payer_id: string;
  payee_id: string | null;
  amount: number;
  status: EscrowStatus;
  created_at: string;
  resolved_at: string | null;
}

export interface QuestReview {
  id: string;
  quest_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  sticker: StickerId | null;
  comment: string;
  created_at: string;
}

export interface Badge {
  id: BadgeId;
  name: string;
  description: string;
  icon: string;
  criteria_key: string;
}

export interface UserBadge {
  id: string;
  user_id: string;
  badge_id: BadgeId;
  awarded_at: string;
}

export interface SafetyReport {
  id: string;
  reporter_id: string;
  reported_user_id: string | null;
  quest_id: string | null;
  message_id: string | null;
  reason: SafetyReportReason;
  details: string;
  evidence_url: string | null;
  status: ReportStatus;
  moderator_notes: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  is_campus_verified: boolean;
  level: number;
  weekly_xp: number;
  weekly_quests_completed: number;
  stickers_count: number;
}

export interface CreditPaymongoTopupArgs {
  p_user_id: string;
  p_credits: number;
  p_payment_ref: string;
  p_package_id?: string | null;
}

export interface CreditPaymongoTopupResult {
  credited: boolean;
  duplicate: boolean;
  new_balance: number;
}

export interface AtomicWalletBalanceResult {
  ok: boolean;
  duplicate: boolean;
  new_balance: number;
  error_message: string | null;
}

export interface AtomicPayoutReviewResult {
  ok: boolean;
  refunded: boolean;
  new_balance: number | null;
  error_message: string | null;
}
