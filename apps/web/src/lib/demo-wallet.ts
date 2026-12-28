import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {
  ECONOMY_CONFIG,
  TREAT_SHOP_MAP,
  type CreditLedgerEntry,
  type CreditLedgerEntryType,
  type ShopItemId,
} from "@sidequest/shared";
import type { DemoUser } from "@/lib/demo-auth";
import {
  findDemoAccountByUsername,
  listAllDemoAccounts,
  setDemoAccountCredits,
} from "@/lib/demo-store";

interface StoredLedgerEntry extends CreditLedgerEntry {
  idempotency_key: string;
}

interface CheckinRecord {
  lastDate: string; // YYYY-MM-DD in Asia/Manila
  streakCount: number;
  streakFreezes: number;
  lastRefillAt?: string;
  ownedItems?: ShopItemId[];
  equippedFrame?: ShopItemId | null;
}

interface DemoWalletDb {
  ledger: StoredLedgerEntry[];
  checkins: Record<string, CheckinRecord>;
}

const PRIMARY_WALLET_PATH = path.join(process.cwd(), ".demo-wallet.json");
const FALLBACK_WALLET_PATH = path.join(os.tmpdir(), "sidequest-demo-wallet.json");

function getManilaDateString(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getYesterdayManila(todayStr: string): string {
  const [y, m, d] = todayStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function readDb(): DemoWalletDb {
  const target = fs.existsSync(PRIMARY_WALLET_PATH)
    ? PRIMARY_WALLET_PATH
    : fs.existsSync(FALLBACK_WALLET_PATH)
      ? FALLBACK_WALLET_PATH
      : null;
  if (!target) {
    return { ledger: [], checkins: {} };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(target, "utf8")) as Partial<DemoWalletDb>;
    return {
      ledger: Array.isArray(raw.ledger) ? raw.ledger : [],
      checkins: raw.checkins && typeof raw.checkins === "object" ? raw.checkins : {},
    };
  } catch {
    return { ledger: [], checkins: {} };
  }
}

function writeDb(db: DemoWalletDb): void {
  const json = JSON.stringify(db, null, 2);
  try {
    fs.writeFileSync(PRIMARY_WALLET_PATH, json, "utf8");
  } catch {
    fs.writeFileSync(FALLBACK_WALLET_PATH, json, "utf8");
  }
}

function ensureInitialLedger(db: DemoWalletDb, user: DemoUser): void {
  const hasAny = db.ledger.some((e) => e.user_id === user.id);
  if (!hasAny) {
    db.ledger.push({
      id: crypto.randomUUID(),
      user_id: user.id,
      entry_type: "signup_bonus",
      amount: user.creditsBalance,
      balance_after: user.creditsBalance,
      description: "Welcome starter Treat Jar credits",
      ref_type: "profile",
      ref_id: user.id,
      idempotency_key: `signup:${user.id}`,
      created_at: new Date().toISOString(),
    });
    writeDb(db);
  }
}

function getCappedSystemEarned(entries: StoredLedgerEntry[], userId: string): {
  dailyUsed: number;
  weeklyUsed: number;
} {
  const now = Date.now();
  const oneDayAgo = now - 24 * 60 * 60 * 1000;
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const cappedTypes = new Set<CreditLedgerEntryType>([
    "daily_checkin",
    "streak_bonus",
    "kindness_bonus",
    "sticker_bonus",
    "level_bonus",
    "badge_bonus",
  ]);

  let dailyUsed = 0;
  let weeklyUsed = 0;

  for (const e of entries) {
    if (e.user_id !== userId || e.amount <= 0 || !cappedTypes.has(e.entry_type)) continue;
    const ts = Date.parse(e.created_at);
    if (ts >= sevenDaysAgo) weeklyUsed += e.amount;
    if (ts >= oneDayAgo) dailyUsed += e.amount;
  }

  return { dailyUsed, weeklyUsed };
}

export interface WalletSnapshot {
  balance: number;
  inEscrow: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
  earnedThisWeek: number;
  dailyUsed: number;
  dailyCap: number;
  weeklyUsed: number;
  weeklyCap: number;
  streakCount: number;
  streakFreezes: number;
  checkedInToday: boolean;
  canClaimProfileBonus: boolean;
  canClaimRefill: boolean;
  ownedItems: ShopItemId[];
  equippedFrame: ShopItemId | null;
  ledger: CreditLedgerEntry[];
}

export function getDemoWalletSnapshot(user: DemoUser): WalletSnapshot {
  const db = readDb();
  ensureInitialLedger(db, user);

  const userEntries = db.ledger
    .filter((e) => e.user_id === user.id)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  let lifetimeEarned = 0;
  let lifetimeSpent = 0;
  let earnedThisWeek = 0;
  let inEscrow = 0;

  for (const e of userEntries) {
    if (e.entry_type === "escrow_hold") {
      inEscrow += Math.abs(e.amount);
    } else if (e.entry_type === "escrow_refund" || e.entry_type === "escrow_payout") {
      inEscrow = Math.max(0, inEscrow - Math.abs(e.amount));
    }
    if (e.amount > 0) {
      lifetimeEarned += e.amount;
      if (Date.parse(e.created_at) >= sevenDaysAgo) earnedThisWeek += e.amount;
    } else if (e.amount < 0) {
      lifetimeSpent += Math.abs(e.amount);
    }
  }

  const { dailyUsed, weeklyUsed } = getCappedSystemEarned(db.ledger, user.id);
  const checkin = db.checkins[user.id];
  const today = getManilaDateString();
  const checkedInToday = checkin?.lastDate === today;

  const hasProfileBonus = userEntries.some((e) => e.entry_type === "profile_bonus");
  const profileComplete = Boolean(user.displayName && user.campusName && user.bio);

  const lastRefillMs = checkin?.lastRefillAt ? Date.parse(checkin.lastRefillAt) : 0;
  const refillCooldownMs = ECONOMY_CONFIG.COMMUNITY_REFILL_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  const canClaimRefill =
    user.creditsBalance < ECONOMY_CONFIG.COMMUNITY_REFILL_THRESHOLD &&
    Date.now() - lastRefillMs >= refillCooldownMs;

  return {
    balance: user.creditsBalance,
    inEscrow,
    lifetimeEarned,
    lifetimeSpent,
    earnedThisWeek,
    dailyUsed,
    dailyCap: ECONOMY_CONFIG.DAILY_SYSTEM_CAP,
    weeklyUsed,
    weeklyCap: ECONOMY_CONFIG.WEEKLY_SYSTEM_CAP,
    streakCount: checkin?.streakCount ?? 0,
    streakFreezes: checkin?.streakFreezes ?? 0,
    checkedInToday,
    canClaimProfileBonus: !hasProfileBonus && profileComplete,
    canClaimRefill,
    ownedItems: checkin?.ownedItems ?? [],
    equippedFrame: checkin?.equippedFrame ?? null,
    ledger: userEntries.map((entry) => ({
      id: entry.id,
      user_id: entry.user_id,
      entry_type: entry.entry_type,
      amount: entry.amount,
      balance_after: entry.balance_after,
      description: entry.description,
      ref_type: entry.ref_type,
      ref_id: entry.ref_id,
      created_at: entry.created_at,
    })),
  };
}

function appendEntry(
  db: DemoWalletDb,
  user: DemoUser,
  entryType: CreditLedgerEntryType,
  amount: number,
  description: string,
  idempotencyKey: string,
  refType: string | null = null,
  refId: string | null = null,
): { user: DemoUser; error?: string } {
  if (db.ledger.some((e) => e.idempotency_key === idempotencyKey)) {
    return { user, error: "Already claimed." };
  }

  const nextBalance = user.creditsBalance + amount;
  if (nextBalance < 0) {
    return { user, error: "Insufficient Treat Jar credits." };
  }

  const updated = setDemoAccountCredits(user.id, nextBalance) ?? {
    ...user,
    creditsBalance: nextBalance,
  };

  db.ledger.push({
    id: crypto.randomUUID(),
    user_id: user.id,
    entry_type: entryType,
    amount,
    balance_after: nextBalance,
    description,
    ref_type: refType,
    ref_id: refId,
    idempotency_key: idempotencyKey,
    created_at: new Date().toISOString(),
  });
  writeDb(db);
  return { user: updated };
}

export function claimDemoDailyCheckin(user: DemoUser): {
  user: DemoUser;
  awarded: number;
  streakCount: number;
  error?: string;
} {
  const db = readDb();
  ensureInitialLedger(db, user);

  const today = getManilaDateString();
  const yesterday = getYesterdayManila(today);
  const existing = db.checkins[user.id];

  if (existing?.lastDate === today) {
    return {
      user,
      awarded: 0,
      streakCount: existing.streakCount,
      error: "You already claimed today's check-in.",
    };
  }

  const { dailyUsed, weeklyUsed } = getCappedSystemEarned(db.ledger, user.id);
  let nextStreak = 1;
  let freezes = existing?.streakFreezes ?? 0;

  if (existing?.lastDate === yesterday) {
    nextStreak = existing.streakCount + 1;
  } else if (existing && existing.streakCount > 0 && freezes > 0) {
    // Consume one Streak Freeze to preserve streak
    freezes -= 1;
    nextStreak = existing.streakCount + 1;
  }

  let reward = ECONOMY_CONFIG.DAILY_CHECKIN_BONUS;
  const hitSeven = nextStreak % 7 === 0;
  if (hitSeven) {
    reward += ECONOMY_CONFIG.STREAK_7_BONUS;
  }

  const remainingDaily = Math.max(0, ECONOMY_CONFIG.DAILY_SYSTEM_CAP - dailyUsed);
  const remainingWeekly = Math.max(0, ECONOMY_CONFIG.WEEKLY_SYSTEM_CAP - weeklyUsed);
  const allowed = Math.min(reward, remainingDaily, remainingWeekly);

  if (allowed <= 0) {
    return {
      user,
      awarded: 0,
      streakCount: existing?.streakCount ?? 0,
      error: "Daily or weekly system reward cap reached. Earn more by completing quests!",
    };
  }

  db.checkins[user.id] = {
    lastDate: today,
    streakCount: nextStreak,
    streakFreezes: freezes,
    lastRefillAt: existing?.lastRefillAt,
    ownedItems: existing?.ownedItems ?? [],
    equippedFrame: existing?.equippedFrame ?? null,
  };

  const baseAmt = Math.min(ECONOMY_CONFIG.DAILY_CHECKIN_BONUS, allowed);
  let res = appendEntry(
    db,
    user,
    "daily_checkin",
    baseAmt,
    `Daily check-in (Day ${nextStreak})`,
    `checkin:${user.id}:${today}`,
    "checkin",
    today,
  );

  if (!res.error && hitSeven && allowed > baseAmt) {
    const streakAmt = allowed - baseAmt;
    res = appendEntry(
      db,
      res.user,
      "streak_bonus",
      streakAmt,
      `7-day check-in streak bonus (Day ${nextStreak})`,
      `streak:${user.id}:${today}`,
      "checkin",
      today,
    );
  }

  return {
    user: res.user,
    awarded: allowed,
    streakCount: nextStreak,
    error: res.error,
  };
}

export function claimDemoProfileBonus(user: DemoUser): { user: DemoUser; error?: string } {
  const db = readDb();
  ensureInitialLedger(db, user);

  if (!user.displayName || !user.campusName || !user.bio) {
    return {
      user,
      error: "Add your Full Name, Campus / School, and Bio in Edit Profile first.",
    };
  }

  return appendEntry(
    db,
    user,
    "profile_bonus",
    ECONOMY_CONFIG.PROFILE_COMPLETE_BONUS,
    "Completed profile details",
    `profile_bonus:${user.id}`,
    "profile",
    user.id,
  );
}

export function claimDemoCommunityRefill(user: DemoUser): { user: DemoUser; error?: string } {
  const db = readDb();
  ensureInitialLedger(db, user);

  if (user.creditsBalance >= ECONOMY_CONFIG.COMMUNITY_REFILL_THRESHOLD) {
    return {
      user,
      error: `Community Refill is only available when your balance is under ${ECONOMY_CONFIG.COMMUNITY_REFILL_THRESHOLD} credits.`,
    };
  }

  const checkin = db.checkins[user.id];
  const lastRefillMs = checkin?.lastRefillAt ? Date.parse(checkin.lastRefillAt) : 0;
  const cooldownMs = ECONOMY_CONFIG.COMMUNITY_REFILL_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  if (Date.now() - lastRefillMs < cooldownMs) {
    return { user, error: "You can claim a Community Refill once every 14 days." };
  }

  db.checkins[user.id] = {
    lastDate: checkin?.lastDate ?? "",
    streakCount: checkin?.streakCount ?? 0,
    streakFreezes: checkin?.streakFreezes ?? 0,
    lastRefillAt: new Date().toISOString(),
    ownedItems: checkin?.ownedItems ?? [],
    equippedFrame: checkin?.equippedFrame ?? null,
  };

  return appendEntry(
    db,
    user,
    "community_refill",
    ECONOMY_CONFIG.COMMUNITY_REFILL_AMOUNT,
    "Community Jar safety refill",
    `refill:${user.id}:${getManilaDateString()}`,
    "community_jar",
    user.id,
  );
}

export function spendDemoCredits(
  user: DemoUser,
  itemId: ShopItemId,
): { user: DemoUser; error?: string } {
  const item = TREAT_SHOP_MAP[itemId];
  if (!item) {
    return { user, error: "Shop item not found." };
  }

  const db = readDb();
  ensureInitialLedger(db, user);

  const c: CheckinRecord = db.checkins[user.id] ?? {
    lastDate: "",
    streakCount: 0,
    streakFreezes: 0,
    ownedItems: [],
    equippedFrame: null,
  };
  const owned = c.ownedItems ?? [];

  if (!item.consumable && owned.includes(item.id)) {
    return { user, error: `You already own ${item.name}.` };
  }

  if (item.id === "streak_freeze") {
    if (c.streakFreezes >= 2) {
      return { user, error: "You already have the maximum of 2 Streak Freezes." };
    }
    c.streakFreezes += 1;
  }

  if (!item.consumable) {
    c.ownedItems = [...owned, item.id];
    if (item.frameClass) {
      c.equippedFrame = item.id;
    }
  }

  db.checkins[user.id] = c;

  const entryType: CreditLedgerEntryType =
    item.id === "streak_freeze"
      ? "streak_freeze"
      : item.category === "boosts"
        ? "boost_purchase"
        : "cosmetic_purchase";

  return appendEntry(
    db,
    user,
    entryType,
    -item.cost,
    `Purchased ${item.name}`,
    `spend:${user.id}:${item.id}:${crypto.randomUUID()}`,
    "shop",
    item.id,
  );
}

export function equipDemoFrame(
  user: DemoUser,
  frameId: ShopItemId | null,
): { user: DemoUser; error?: string } {
  const db = readDb();
  ensureInitialLedger(db, user);
  const c = db.checkins[user.id] ?? {
    lastDate: "",
    streakCount: 0,
    streakFreezes: 0,
    ownedItems: [],
    equippedFrame: null,
  };

  if (frameId !== null) {
    const item = TREAT_SHOP_MAP[frameId];
    if (!item || !item.frameClass) {
      return { user, error: "Invalid avatar frame." };
    }
    if (!(c.ownedItems ?? []).includes(frameId)) {
      return { user, error: "Purchase this frame first to equip it." };
    }
  }

  c.equippedFrame = frameId;
  db.checkins[user.id] = c;
  writeDb(db);
  return { user };
}

export function donateDemoCommunityJar(
  user: DemoUser,
  amount: number,
): { user: DemoUser; error?: string } {
  if (!Number.isInteger(amount) || amount < 5 || amount > 500) {
    return { user, error: "Donations must be between 5 and 500 credits." };
  }
  const db = readDb();
  ensureInitialLedger(db, user);
  return appendEntry(
    db,
    user,
    "community_donation",
    -amount,
    "Donated to Community Jar",
    `donate:${user.id}:${crypto.randomUUID()}`,
    "community_jar",
    user.id,
  );
}

export function tipDemoHelper(
  sender: DemoUser,
  recipientUsername: string,
  amount: number,
): { user: DemoUser; error?: string } {
  if (
    !Number.isInteger(amount) ||
    amount < ECONOMY_CONFIG.MIN_TIP ||
    amount > ECONOMY_CONFIG.MAX_TIP
  ) {
    return {
      user: sender,
      error: `Tips must be between ${ECONOMY_CONFIG.MIN_TIP} and ${ECONOMY_CONFIG.MAX_TIP} credits.`,
    };
  }

  const recipient = findDemoAccountByUsername(recipientUsername);
  if (!recipient) {
    return { user: sender, error: "Helper username not found." };
  }
  if (recipient.id === sender.id) {
    return { user: sender, error: "You cannot tip yourself." };
  }

  const db = readDb();
  ensureInitialLedger(db, sender);
  ensureInitialLedger(db, recipient);

  const txId = crypto.randomUUID();
  const sent = appendEntry(
    db,
    sender,
    "tip_sent",
    -amount,
    `Tipped @${recipient.username}`,
    `tip_sent:${txId}`,
    "tip",
    recipient.id,
  );
  if (sent.error) return sent;

  appendEntry(
    db,
    recipient,
    "tip_received",
    amount,
    `Received tip from @${sender.username}`,
    `tip_recv:${txId}`,
    "tip",
    sender.id,
  );

  return sent;
}

export function holdDemoQuestEscrow(
  user: DemoUser,
  questId: string,
  questTitle: string,
  amount: number,
): { user: DemoUser; error?: string } {
  if (amount <= 0) return { user };
  const db = readDb();
  ensureInitialLedger(db, user);
  return appendEntry(
    db,
    user,
    "escrow_hold",
    -amount,
    `Escrow held for "${questTitle}"`,
    `escrow_hold:${questId}`,
    "quest",
    questId,
  );
}

export interface PlatformLedgerEntry extends CreditLedgerEntry {
  userDisplayName: string;
  username: string;
}

export function getAllPlatformLedgerEntries(): PlatformLedgerEntry[] {
  const accounts = listAllDemoAccounts();
  const db = readDb();
  for (const acc of accounts) {
    ensureInitialLedger(db, acc);
  }
  const byId = new Map(accounts.map((a) => [a.id, a]));
  return db.ledger
    .map((entry) => {
      const owner = byId.get(entry.user_id);
      return {
        ...entry,
        userDisplayName: owner?.displayName ?? "Unknown User",
        username: owner?.username ?? "user",
      };
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}
