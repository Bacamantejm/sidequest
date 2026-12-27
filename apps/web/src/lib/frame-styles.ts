import type { ShopItemId } from "@sidequest/shared";

export const AVATAR_FRAME_WRAPPERS: Partial<Record<ShopItemId, string>> = {
  frame_violet_glow:
    "rounded-full bg-gradient-to-tr from-[#4214D1] via-[#7C3AED] to-[#C084FC] p-[4px] shadow-[0_0_18px_rgba(66,20,209,0.4)]",
  frame_mint_spark:
    "rounded-full bg-gradient-to-tr from-[#0D9488] via-[#2DD4BF] to-[#B2FFF5] p-[4px] shadow-[0_0_18px_rgba(13,148,136,0.4)]",
  frame_gold_hero:
    "rounded-full bg-gradient-to-tr from-[#D97706] via-[#FBBF24] to-[#FEF08A] p-[4px] shadow-[0_0_18px_rgba(245,158,11,0.45)]",
};

export const AVATAR_FRAME_WRAPPERS_SM: Partial<Record<ShopItemId, string>> = {
  frame_violet_glow:
    "rounded-full bg-gradient-to-tr from-[#4214D1] via-[#7C3AED] to-[#C084FC] p-[2.5px] shadow-[0_0_12px_rgba(124,58,237,0.45)]",
  frame_mint_spark:
    "rounded-full bg-gradient-to-tr from-[#0D9488] via-[#2DD4BF] to-[#B2FFF5] p-[2.5px] shadow-[0_0_12px_rgba(45,212,191,0.45)]",
  frame_gold_hero:
    "rounded-full bg-gradient-to-tr from-[#D97706] via-[#FBBF24] to-[#FEF08A] p-[2.5px] shadow-[0_0_12px_rgba(251,191,36,0.5)]",
};
