export const ECONOMY_CONFIG = {
  SIGNUP_BONUS: 100,
  PROFILE_COMPLETE_BONUS: 10,
  CAMPUS_VERIFY_BONUS: 25,
  DAILY_CHECKIN_BONUS: 2,
  STREAK_7_BONUS: 10,
  KINDNESS_BONUS: 5,
  KINDNESS_WEEKLY_LIMIT: 3,
  STICKER_BONUS: 2,
  STICKER_WEEKLY_LIMIT: 5,
  LEVEL_UP_BONUS: 15,
  DAILY_SYSTEM_CAP: 30,
  WEEKLY_SYSTEM_CAP: 120,
  PLATFORM_FEE_RATE: 0.05,
  MIN_BOUNTY: 5,
  MAX_BOUNTY: 500,
  MIN_TIP: 5,
  MAX_TIP: 50,
  DAILY_TIP_CAP: 200,
  BOOST_24H_COST: 15,
  SPOTLIGHT_48H_COST: 25,
  EXTRA_SLOT_COST: 3,
  PRIORITY_APPLY_COST: 3,
  STREAK_FREEZE_COST: 10,
  USERNAME_CHANGE_COST: 20,
  COMMUNITY_REFILL_AMOUNT: 15,
  COMMUNITY_REFILL_THRESHOLD: 10,
  COMMUNITY_REFILL_COOLDOWN_DAYS: 14,
} as const;

export type CreditLedgerEntryType =
  | "signup_bonus"
  | "profile_bonus"
  | "verification_bonus"
  | "daily_checkin"
  | "streak_bonus"
  | "kindness_bonus"
  | "sticker_bonus"
  | "level_bonus"
  | "badge_bonus"
  | "leaderboard_prize"
  | "referral_bonus"
  | "escrow_hold"
  | "escrow_payout"
  | "escrow_refund"
  | "platform_fee"
  | "tip_sent"
  | "tip_received"
  | "boost_purchase"
  | "slot_purchase"
  | "priority_apply"
  | "cosmetic_purchase"
  | "streak_freeze"
  | "community_refill"
  | "community_donation"
  | "topup_purchase"
  | "payout_hold"
  | "payout_refund"
  | "admin_adjustment";

export interface CreditLedgerEntry {
  id: string;
  user_id: string;
  entry_type: CreditLedgerEntryType;
  amount: number;
  balance_after: number;
  description: string;
  ref_type: string | null;
  ref_id: string | null;
  created_at: string;
}

export const LEDGER_TYPE_LABELS: Record<CreditLedgerEntryType, string> = {
  signup_bonus: "Sign-Up Bonus",
  profile_bonus: "Profile Completed",
  verification_bonus: "Campus Verified",
  daily_checkin: "Daily Check-In",
  streak_bonus: "7-Day Streak",
  kindness_bonus: "Kindness Bonus",
  sticker_bonus: "Sticker Reward",
  level_bonus: "Level-Up Bonus",
  badge_bonus: "Badge Unlocked",
  leaderboard_prize: "Neighbor Hero Prize",
  referral_bonus: "Referral Bonus",
  escrow_hold: "Credits Held",
  escrow_payout: "Quest Payout",
  escrow_refund: "Credits Refunded",
  platform_fee: "Platform Fee (5%)",
  tip_sent: "Tip Sent",
  tip_received: "Tip Received",
  boost_purchase: "Quest Boost",
  slot_purchase: "Extra Quest Slot",
  priority_apply: "Priority Apply",
  cosmetic_purchase: "Treat Shop Item",
  streak_freeze: "Streak Freeze",
  community_refill: "Community Refill",
  community_donation: "Community Donation",
  topup_purchase: "Credit Top-Up",
  payout_hold: "Cash-Out Hold",
  payout_refund: "Cash-Out Refund",
  admin_adjustment: "Moderator Adjustment",
};

/**
 * Computes the 5% platform fee (rounded up to whole credits, minimum 1).
 */
export function calculatePlatformFee(bountyCredits: number): number {
  if (bountyCredits <= 0) return 0;
  return Math.max(1, Math.ceil(bountyCredits * ECONOMY_CONFIG.PLATFORM_FEE_RATE));
}

export function calculateNetPayout(bountyCredits: number): number {
  if (bountyCredits <= 0) return 0;
  return Math.max(0, bountyCredits - calculatePlatformFee(bountyCredits));
}

export type ShopItemCategory = "boosts" | "perks" | "cosmetics";

export type ShopItemId =
  | "streak_freeze"
  | "boost_24h"
  | "spotlight_48h"
  | "sticker_pack_campus"
  | "frame_violet_glow"
  | "frame_mint_spark"
  | "frame_gold_hero";

export interface TreatShopItem {
  id: ShopItemId;
  name: string;
  category: ShopItemCategory;
  cost: number;
  description: string;
  consumable: boolean;
  frameClass?: string;
}

export const TREAT_SHOP_ITEMS: TreatShopItem[] = [
  {
    id: "streak_freeze",
    name: "Streak Freeze",
    category: "perks",
    cost: ECONOMY_CONFIG.STREAK_FREEZE_COST,
    description: "Protects your daily check-in streak if you miss a day (max 2 held).",
    consumable: true,
  },
  {
    id: "boost_24h",
    name: "24h Quest Boost",
    category: "boosts",
    cost: ECONOMY_CONFIG.BOOST_24H_COST,
    description: "Pin your open quest near the top of the Quest Board for 24 hours.",
    consumable: true,
  },
  {
    id: "spotlight_48h",
    name: "48h Hero Spotlight",
    category: "boosts",
    cost: ECONOMY_CONFIG.SPOTLIGHT_48H_COST,
    description: "Feature your quest in the top spotlight slot for 48 hours.",
    consumable: true,
  },
  {
    id: "sticker_pack_campus",
    name: "Campus MVP Sticker Pack",
    category: "cosmetics",
    cost: 30,
    description: "Unlock extra celebratory Happy-Helper Stickers to send after quests.",
    consumable: false,
  },
  {
    id: "frame_violet_glow",
    name: "Violet Glow Frame",
    category: "cosmetics",
    cost: 45,
    description: "Signature deep-violet ring around your profile avatar.",
    consumable: false,
    frameClass: "ring-4 ring-[#4214D1] shadow-[0_0_0_5px_rgba(66,20,209,0.22)] border-card",
  },
  {
    id: "frame_mint_spark",
    name: "Mint Spark Frame",
    category: "cosmetics",
    cost: 60,
    description: "Fresh mint-teal avatar ring for standout campus helpers.",
    consumable: false,
    frameClass: "ring-4 ring-[#0D9488] shadow-[0_0_0_5px_rgba(178,255,245,0.95)] border-card",
  },
  {
    id: "frame_gold_hero",
    name: "Neighbor Hero Gold Frame",
    category: "cosmetics",
    cost: 80,
    description: "Warm golden ring celebrating top community contributors.",
    consumable: false,
    frameClass: "ring-4 ring-amber-400 shadow-[0_0_0_5px_rgba(251,191,36,0.35)] border-card",
  },
];

export const TREAT_SHOP_MAP: Record<ShopItemId, TreatShopItem> = Object.fromEntries(
  TREAT_SHOP_ITEMS.map((item) => [item.id, item]),
) as Record<ShopItemId, TreatShopItem>;
