export function computeDueAt(startedAtIso: string, promisedDurationMinutes: number): string {
  const startMs = Date.parse(startedAtIso);
  if (Number.isNaN(startMs)) {
    throw new Error("Invalid startedAt ISO timestamp");
  }
  const dueMs = startMs + promisedDurationMinutes * 60_000;
  return new Date(dueMs).toISOString();
}

export interface RemainingTime {
  totalMs: number;
  isOverdue: boolean;
  hours: number;
  minutes: number;
  seconds: number;
}

export function getRemainingTime(dueAtIso: string, nowMs = Date.now()): RemainingTime {
  const dueMs = Date.parse(dueAtIso);
  if (Number.isNaN(dueMs)) {
    return { totalMs: 0, isOverdue: false, hours: 0, minutes: 0, seconds: 0 };
  }
  const diff = dueMs - nowMs;
  const isOverdue = diff < 0;
  const absSeconds = Math.floor(Math.abs(diff) / 1000);
  const hours = Math.floor(absSeconds / 3600);
  const minutes = Math.floor((absSeconds % 3600) / 60);
  const seconds = absSeconds % 60;
  return { totalMs: diff, isOverdue, hours, minutes, seconds };
}

export function formatRemainingTime(dueAtIso: string, nowMs = Date.now()): string {
  const { isOverdue, hours, minutes, seconds } = getRemainingTime(dueAtIso, nowMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  const core = hours > 0 ? `${hours}h ${pad(minutes)}m ${pad(seconds)}s` : `${pad(minutes)}m ${pad(seconds)}s`;
  return isOverdue ? `Overdue by ${core}` : `${core} left`;
}
