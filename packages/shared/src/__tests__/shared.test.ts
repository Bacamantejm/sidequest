import { describe, expect, it } from "vitest";
import {
  QUEST_CATEGORIES,
  BADGE_DEFINITIONS,
  HAPPY_HELPER_STICKERS,
  canTransitionQuestStatus,
  assertQuestTransition,
  calculateCreditSplit,
  calculateQuestXp,
  calculateLevelFromXp,
  getLevelProgress,
  isCampusEmailDomain,
  computeDueAt,
  formatRemainingTime,
  createQuestSchema,
  safetyReportSchema,
} from "../index";

describe("SideQuest @sidequest/shared constants", () => {
  it("exposes all 8 quest categories and 6 badges", () => {
    expect(QUEST_CATEGORIES).toHaveLength(8);
    expect(BADGE_DEFINITIONS).toHaveLength(6);
    expect(HAPPY_HELPER_STICKERS).toHaveLength(5);
  });
});

describe("Quest state machine & Treat Jar split", () => {
  it("allows valid transitions and rejects invalid transitions", () => {
    expect(canTransitionQuestStatus("open", "in_progress")).toBe(true);
    expect(canTransitionQuestStatus("in_progress", "pending_confirmation")).toBe(true);
    expect(canTransitionQuestStatus("pending_confirmation", "completed")).toBe(true);
    expect(canTransitionQuestStatus("in_progress", "disputed")).toBe(true);
    expect(canTransitionQuestStatus("completed", "open")).toBe(false);
    expect(() => assertQuestTransition("cancelled", "completed")).toThrow();
  });

  it("splits Team-Up credits fairly with deterministic remainder", () => {
    expect(calculateCreditSplit(100, 3)).toEqual([34, 33, 33]);
    expect(calculateCreditSplit(60, 2)).toEqual([30, 30]);
    expect(() => calculateCreditSplit(50, 0)).toThrow();
  });
});

describe("XP, leveling, and campus verification", () => {
  it("calculates bonus XP for team-up and Help-a-Friend Wall quests", () => {
    expect(calculateQuestXp({ category: "tiny_15min_jobs", isTeamUp: false })).toBe(25);
    expect(
      calculateQuestXp({ category: "help_a_friend_wall", isTeamUp: true, hasSticker: true }),
    ).toBe(70);
  });

  it("computes levels and progress accurately", () => {
    expect(calculateLevelFromXp(0)).toBe(1);
    expect(calculateLevelFromXp(100)).toBe(2);
    expect(calculateLevelFromXp(300)).toBe(3);
    const progress = getLevelProgress(150);
    expect(progress.level).toBe(2);
    expect(progress.nextLevelXp).toBe(300);
  });

  it("validates campus email domains", () => {
    expect(isCampusEmailDomain("student@university.edu.ph")).toBe(true);
    expect(isCampusEmailDomain("alex@stanford.edu")).toBe(true);
    expect(isCampusEmailDomain("random@gmail.com")).toBe(false);
  });
});

describe("Promise timer helpers", () => {
  it("computes dueAt and formats remaining/overdue time", () => {
    const start = "2026-12-15T10:00:00.000Z";
    const due = computeDueAt(start, 15);
    expect(due).toBe("2026-12-15T10:15:00.000Z");
    expect(formatRemainingTime(due, Date.parse("2026-12-15T10:10:00.000Z"))).toBe("05m 00s left");
    expect(formatRemainingTime(due, Date.parse("2026-12-15T10:17:00.000Z"))).toBe(
      "Overdue by 02m 00s",
    );
  });
});

describe("Zod validation schemas", () => {
  it("enforces credit minimum on credit quests and allows valid quests", () => {
    const invalidCredit = createQuestSchema.safeParse({
      title: "Help me review math",
      description: "Need quick help checking 5 algebra exercises before class.",
      category: "homework_helpers",
      reward_type: "credits",
      reward_credits: 2,
      promised_duration_minutes: 30,
      max_helpers: 1,
      is_campus_only: false,
    });
    expect(invalidCredit.success).toBe(false);

    const validSwap = createQuestSchema.safeParse({
      title: "MLBB Mythic Duo Rank Push",
      description: "Looking for a tank/roam buddy for 2 quick rank matches tonight!",
      category: "game_buddies",
      reward_type: "skill_swap",
      reward_details: "I will design your Canva presentation slides in return",
      promised_duration_minutes: 45,
      max_helpers: 2,
      is_campus_only: false,
    });
    expect(validSwap.success).toBe(true);
  });

  it("validates Help-Me-Now safety reports", () => {
    const res = safetyReportSchema.safeParse({
      reason: "asked_for_passwords_or_private_info",
      details: "User asked me to send my school portal password inside chat.",
    });
    expect(res.success).toBe(true);
  });
});
