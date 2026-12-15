import type { QuestStatus } from "../constants/quest";

const ALLOWED_TRANSITIONS: Record<QuestStatus, readonly QuestStatus[]> = {
  open: ["in_progress", "cancelled", "disputed"],
  in_progress: ["pending_confirmation", "cancelled", "disputed"],
  pending_confirmation: ["completed", "in_progress", "disputed"],
  completed: [],
  cancelled: [],
  disputed: ["in_progress", "completed", "cancelled"],
};

export function getAllowedNextStatuses(current: QuestStatus): readonly QuestStatus[] {
  return ALLOWED_TRANSITIONS[current];
}

export function canTransitionQuestStatus(from: QuestStatus, to: QuestStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertQuestTransition(from: QuestStatus, to: QuestStatus): void {
  if (!canTransitionQuestStatus(from, to)) {
    throw new Error(`Invalid quest status transition: ${from} -> ${to}`);
  }
}

/**
 * Splits total Treat Jar credits across Team-Up helpers deterministically.
 * Any remainder from integer division goes to the earliest accepted helpers (+1 each).
 */
export function calculateCreditSplit(totalCredits: number, helperCount: number): number[] {
  if (helperCount <= 0 || !Number.isInteger(helperCount)) {
    throw new Error("helperCount must be a positive integer");
  }
  if (totalCredits < 0 || !Number.isInteger(totalCredits)) {
    throw new Error("totalCredits must be a non-negative integer");
  }
  const base = Math.floor(totalCredits / helperCount);
  const remainder = totalCredits % helperCount;
  return Array.from({ length: helperCount }, (_, index) => base + (index < remainder ? 1 : 0));
}
