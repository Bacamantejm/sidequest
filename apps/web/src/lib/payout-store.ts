import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { isAdminRole, type DemoUser } from "@/lib/demo-auth";
import { getSystemSettingsAsync, recordAuditLogAsync } from "@/lib/admin-store";
import { getSupabaseServiceConfig, sbRest } from "@/lib/supabase/service-rest";

export type PayoutMethod = "gcash" | "maya" | "bank";
export type PayoutStatus = "pending" | "approved" | "paid" | "rejected";

export interface PayoutRequestRecord {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  creditsAmount: number;
  feePercent: number;
  feeCredits: number;
  netAmountPhp: number;
  payoutMethod: PayoutMethod;
  accountName: string;
  accountNumber: string;
  status: PayoutStatus;
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

const PRIMARY_PAYOUTS_PATH = path.join(process.cwd(), ".demo-payouts.json");
const FALLBACK_PAYOUTS_PATH = path.join(os.tmpdir(), "sidequest-demo-payouts.json");

function readLocalPayouts(): PayoutRequestRecord[] {
  const file = fs.existsSync(PRIMARY_PAYOUTS_PATH)
    ? PRIMARY_PAYOUTS_PATH
    : fs.existsSync(FALLBACK_PAYOUTS_PATH)
      ? FALLBACK_PAYOUTS_PATH
      : null;
  if (!file) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return Array.isArray(parsed) ? (parsed as PayoutRequestRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalPayouts(items: PayoutRequestRecord[]): void {
  const json = JSON.stringify(items, null, 2);
  try {
    fs.writeFileSync(PRIMARY_PAYOUTS_PATH, json, "utf8");
  } catch {
    fs.writeFileSync(FALLBACK_PAYOUTS_PATH, json, "utf8");
  }
}

interface DbPayoutRow {
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  credits_amount: number;
  fee_percent: number;
  fee_credits: number;
  net_amount_php: number | string;
  payout_method: PayoutMethod;
  account_name: string;
  account_number: string;
  status: PayoutStatus;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

function mapDbRow(r: DbPayoutRow): PayoutRequestRecord {
  return {
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    userName: r.user_name,
    creditsAmount: r.credits_amount,
    feePercent: r.fee_percent,
    feeCredits: r.fee_credits,
    netAmountPhp: Number(r.net_amount_php),
    payoutMethod: r.payout_method,
    accountName: r.account_name,
    accountNumber: r.account_number,
    status: r.status,
    adminNote: r.admin_note,
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at,
  };
}

export async function getPlatformFeePercentAsync(): Promise<number> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return 5;
  const { data } = await sbRest<{ platform_fee_percent?: number }[]>(
    cfg,
    "system_settings?id=eq.1&select=platform_fee_percent",
  );
  const fee = data?.[0]?.platform_fee_percent;
  return typeof fee === "number" && fee >= 0 && fee <= 30 ? fee : 5;
}

export async function listPayoutRequestsAsync(actor: DemoUser): Promise<PayoutRequestRecord[]> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) {
    const all = readLocalPayouts();
    return isAdminRole(actor.role) ? all : all.filter((p) => p.userId === actor.id);
  }
  const filter = isAdminRole(actor.role) ? "" : `user_id=eq.${encodeURIComponent(actor.id)}&`;
  const { data } = await sbRest<DbPayoutRow[]>(
    cfg,
    `payout_requests?${filter}select=*&order=created_at.desc&limit=100`,
  );
  return (data ?? []).map(mapDbRow);
}

export async function createPayoutRequestAsync(
  actor: DemoUser,
  input: {
    creditsAmount: number;
    payoutMethod: PayoutMethod;
    accountName: string;
    accountNumber: string;
  },
): Promise<{ payout?: PayoutRequestRecord; payouts: PayoutRequestRecord[]; error?: string }> {
  const amount = Math.floor(input.creditsAmount);
  if (!Number.isFinite(amount) || amount < 50) {
    return {
      payouts: await listPayoutRequestsAsync(actor),
      error: "Minimum cash-out is 50 Treat Jar Credits (₱50).",
    };
  }
  const accountName = input.accountName.trim();
  const accountNumber = input.accountNumber.trim();
  if (accountName.length < 2 || accountNumber.length < 5) {
    return {
      payouts: await listPayoutRequestsAsync(actor),
      error: "Please enter a valid account name and account/mobile number.",
    };
  }

  const feePercent = await getPlatformFeePercentAsync();
  const feeCredits = Math.round((amount * feePercent) / 100);
  const netAmountPhp = Math.max(0, amount - feeCredits);

  const cfg = getSupabaseServiceConfig();
  if (!cfg) {
    if (actor.creditsBalance < amount) {
      return {
        payouts: await listPayoutRequestsAsync(actor),
        error: `Insufficient credits. Available: ${actor.creditsBalance} Credits.`,
      };
    }
    const item: PayoutRequestRecord = {
      id: crypto.randomUUID(),
      userId: actor.id,
      userEmail: actor.email,
      userName: actor.displayName,
      creditsAmount: amount,
      feePercent,
      feeCredits,
      netAmountPhp,
      payoutMethod: input.payoutMethod,
      accountName,
      accountNumber,
      status: "pending",
      adminNote: null,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
    };
    const items = readLocalPayouts();
    items.unshift(item);
    writeLocalPayouts(items);
    return { payout: item, payouts: await listPayoutRequestsAsync(actor) };
  }

  const { data: profRows } = await sbRest<{ credits_balance?: number }[]>(
    cfg,
    `profiles?id=eq.${encodeURIComponent(actor.id)}&select=credits_balance`,
  );
  const currentBal = profRows?.[0]?.credits_balance ?? actor.creditsBalance;
  if (currentBal < amount) {
    return {
      payouts: await listPayoutRequestsAsync(actor),
      error: `Insufficient credits. Available: ${currentBal} Credits.`,
    };
  }

  const nextBal = currentBal - amount;
  await sbRest(cfg, `profiles?id=eq.${encodeURIComponent(actor.id)}`, {
    method: "PATCH",
    body: { credits_balance: nextBal, updated_at: new Date().toISOString() },
  });

  const payoutId = crypto.randomUUID();
  await sbRest(cfg, "credit_ledger", {
    method: "POST",
    body: {
      user_id: actor.id,
      entry_type: "payout_hold",
      amount: -amount,
      balance_after: nextBal,
      note: `Cash-out request (${input.payoutMethod.toUpperCase()} • ₱${netAmountPhp} net after ${feePercent}% fee)`,
      idempotency_key: `payout-hold-${payoutId}`,
    },
  });

  const { data: inserted } = await sbRest<DbPayoutRow[]>(cfg, "payout_requests", {
    method: "POST",
    prefer: "return=representation",
    body: {
      id: payoutId,
      user_id: actor.id,
      user_email: actor.email,
      user_name: actor.displayName,
      credits_amount: amount,
      fee_percent: feePercent,
      fee_credits: feeCredits,
      net_amount_php: netAmountPhp,
      payout_method: input.payoutMethod,
      account_name: accountName,
      account_number: accountNumber,
      status: "pending",
    },
  });

  // Notify admins
  await getSystemSettingsAsync();
  return {
    payout: inserted?.[0] ? mapDbRow(inserted[0]) : undefined,
    payouts: await listPayoutRequestsAsync(actor),
  };
}

export async function reviewPayoutRequestAsync(
  actor: DemoUser,
  input: { payoutId: string; status: "approved" | "paid" | "rejected"; adminNote?: string },
): Promise<{ payouts: PayoutRequestRecord[]; error?: string }> {
  if (!isAdminRole(actor.role)) {
    return { payouts: [], error: "Forbidden: Administrator access required." };
  }

  const nowIso = new Date().toISOString();
  const cfg = getSupabaseServiceConfig();
  if (!cfg) {
    const items = readLocalPayouts();
    const target = items.find((p) => p.id === input.payoutId);
    if (!target) return { payouts: items, error: "Payout request not found." };
    target.status = input.status;
    target.adminNote = input.adminNote?.trim() || null;
    target.reviewedAt = nowIso;
    writeLocalPayouts(items);
    return { payouts: items };
  }

  const { data: rows } = await sbRest<DbPayoutRow[]>(
    cfg,
    `payout_requests?id=eq.${encodeURIComponent(input.payoutId)}&select=*`,
  );
  const target = rows?.[0];
  if (!target) {
    return { payouts: await listPayoutRequestsAsync(actor), error: "Payout request not found." };
  }

  if (input.status === "rejected" && target.status !== "rejected") {
    const { data: profRows } = await sbRest<{ credits_balance?: number }[]>(
      cfg,
      `profiles?id=eq.${encodeURIComponent(target.user_id)}&select=credits_balance`,
    );
    const currentBal = profRows?.[0]?.credits_balance ?? 0;
    const refundedBal = currentBal + target.credits_amount;
    await sbRest(cfg, `profiles?id=eq.${encodeURIComponent(target.user_id)}`, {
      method: "PATCH",
      body: { credits_balance: refundedBal, updated_at: nowIso },
    });
    await sbRest(cfg, "credit_ledger", {
      method: "POST",
      body: {
        user_id: target.user_id,
        entry_type: "payout_refund",
        amount: target.credits_amount,
        balance_after: refundedBal,
        note: `Payout rejected & refunded: ${input.adminNote?.trim() || "Cancelled by admin"}`,
        idempotency_key: `payout-refund-${target.id}`,
      },
    });
  }

  await sbRest(cfg, `payout_requests?id=eq.${encodeURIComponent(input.payoutId)}`, {
    method: "PATCH",
    body: {
      status: input.status,
      admin_note: input.adminNote?.trim() || null,
      reviewed_by: actor.id,
      reviewed_at: nowIso,
    },
  });

  await recordAuditLogAsync({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "SETTINGS_UPDATED",
    targetUserId: target.user_id,
    targetEmail: target.user_email,
    details: `Payout ${target.id.slice(0, 8)} (${target.credits_amount} Cr / ₱${target.net_amount_php}) marked ${input.status.toUpperCase()}`,
  });

  return { payouts: await listPayoutRequestsAsync(actor) };
}
