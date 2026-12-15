import type { QuestCategoryId } from "../constants/categories";

export const BASE_QUEST_XP = 25;
export const TEAM_UP_BONUS_XP = 15;
export const KINDNESS_WALL_BONUS_XP = 20;
export const STICKER_BONUS_XP = 10;

export function calculateQuestXp(options: {
  category: QuestCategoryId;
  isTeamUp: boolean;
  hasSticker?: boolean;
}): number {
  let xp = BASE_QUEST_XP;
  if (options.isTeamUp) {
    xp += TEAM_UP_BONUS_XP;
  }
  if (options.category === "help_a_friend_wall") {
    xp += KINDNESS_WALL_BONUS_XP;
  }
  if (options.hasSticker) {
    xp += STICKER_BONUS_XP;
  }
  return xp;
}

/**
 * Level curve: Level 1 starts at 0 XP, Level 2 at 100 XP, Level 3 at 250 XP, etc.
 * Threshold for level L (L >= 1): 50 * (L - 1) * L
 */
export function getXpThresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  return 50 * (level - 1) * level;
}

export function calculateLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  while (safeXp >= getXpThresholdForLevel(level + 1)) {
    level += 1;
  }
  return level;
}

export function getLevelProgress(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = calculateLevelFromXp(safeXp);
  const currentLevelXp = getXpThresholdForLevel(level);
  const nextLevelXp = getXpThresholdForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelXp);
  const progressPercent = Math.min(100, Math.round(((safeXp - currentLevelXp) / span) * 100));
  return { level, currentLevelXp, nextLevelXp, progressPercent };
}

const CAMPUS_DOMAIN_SUFFIXES = [".edu", ".edu.ph", ".ac.uk", ".edu.au", ".edu.sg", ".ac.jp"];

export function isCampusEmailDomain(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex === -1) return false;
  const domain = normalized.slice(atIndex + 1);
  if (!domain || domain.includes(" ")) return false;
  return CAMPUS_DOMAIN_SUFFIXES.some((suffix) => domain.endsWith(suffix));
}
