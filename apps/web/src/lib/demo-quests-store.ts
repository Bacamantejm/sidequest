import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import type { Quest, QuestCategoryId, RewardType } from "@sidequest/shared";
import { DEMO_QUESTS } from "@/lib/demo-data";
import type { DemoUser } from "@/lib/demo-auth";
import { holdDemoQuestEscrow } from "@/lib/demo-wallet";

const PRIMARY_QUESTS_PATH = path.join(process.cwd(), ".demo-quests.json");
const FALLBACK_QUESTS_PATH = path.join(os.tmpdir(), "sidequest-demo-quests.json");

function getReadablePath(): string | null {
  if (fs.existsSync(PRIMARY_QUESTS_PATH)) return PRIMARY_QUESTS_PATH;
  if (fs.existsSync(FALLBACK_QUESTS_PATH)) return FALLBACK_QUESTS_PATH;
  return null;
}

function readCustomQuests(): Quest[] {
  const filePath = getReadablePath();
  if (!filePath) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(raw) ? (raw as Quest[]) : [];
  } catch {
    return [];
  }
}

function writeCustomQuests(quests: Quest[]): void {
  const json = JSON.stringify(quests, null, 2);
  try {
    fs.writeFileSync(PRIMARY_QUESTS_PATH, json, "utf8");
  } catch {
    fs.writeFileSync(FALLBACK_QUESTS_PATH, json, "utf8");
  }
}

export function getAllDemoQuests(): Quest[] {
  return [...readCustomQuests(), ...DEMO_QUESTS];
}

export function getDemoQuestById(id: string): Quest | undefined {
  return getAllDemoQuests().find((q) => q.id === id);
}

export function createDemoQuest(
  user: DemoUser,
  input: {
    title: string;
    description: string;
    category: QuestCategoryId;
    reward_type: RewardType;
    reward_credits: number;
    reward_details: string;
    promised_duration_minutes: number;
    max_helpers: number;
    is_campus_only: boolean;
  },
): { quest?: Quest; user: DemoUser; error?: string } {
  const questId = crypto.randomUUID();
  const credits = input.reward_type === "credits" ? input.reward_credits : 0;

  let updatedUser = user;
  if (credits > 0) {
    const escrowRes = holdDemoQuestEscrow(user, questId, input.title, credits);
    if (escrowRes.error) {
      return { user, error: escrowRes.error };
    }
    updatedUser = escrowRes.user;
  }

  const now = new Date().toISOString();
  const quest: Quest = {
    id: questId,
    poster_id: user.id,
    title: input.title,
    description: input.description,
    category: input.category,
    reward_type: input.reward_type,
    reward_credits: credits,
    reward_details: input.reward_details,
    promised_duration_minutes: input.promised_duration_minutes,
    max_helpers: input.max_helpers,
    is_campus_only: input.is_campus_only,
    status: "open",
    started_at: null,
    due_at: null,
    completed_at: null,
    created_at: now,
    updated_at: now,
    poster: {
      id: user.id,
      username: user.username,
      display_name: user.displayName,
      avatar_url: null,
      is_campus_verified: Boolean(user.campusName),
      level: user.level,
    },
  };

  const existing = readCustomQuests();
  existing.unshift(quest);
  writeCustomQuests(existing);

  return { quest, user: updatedUser };
}
