import { NextResponse } from "next/server";
import { payoutRequestSchema } from "@sidequest/shared";
import { getActorFromRequest } from "@/lib/admin-auth";
import { isAdminRole } from "@/lib/demo-auth";
import {
  createPayoutRequestAsync,
  getPlatformFeePercentAsync,
  listPayoutRequestsAsync,
  reviewPayoutRequestAsync,
} from "@/lib/payout-store";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const actor = await getActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const limited = enforceRateLimit(request, "payouts-get", 60, 60 * 1000, actor.id);
  if (limited) return limited;

  const [payouts, platformFeePercent] = await Promise.all([
    listPayoutRequestsAsync(actor),
    getPlatformFeePercentAsync(),
  ]);
  return NextResponse.json({ payouts, platformFeePercent });
}

export async function POST(request: Request) {
  const actor = await getActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const limited = enforceRateLimit(request, "payouts-post", 15, 5 * 60 * 1000, actor.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = payoutRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payout request details." },
      { status: 400 },
    );
  }

  if ("action" in parsed.data) {
    if (!isAdminRole(actor.role)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    const res = await reviewPayoutRequestAsync(actor, {
      payoutId: parsed.data.payoutId,
      status: parsed.data.status,
      adminNote: parsed.data.adminNote,
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ payouts: res.payouts });
  }

  if (actor.approvalStatus === "pending") {
    return NextResponse.json(
      { error: "Your account is awaiting admin approval before requesting payouts." },
      { status: 403 },
    );
  }

  const res = await createPayoutRequestAsync(actor, {
    creditsAmount: parsed.data.creditsAmount,
    payoutMethod: parsed.data.payoutMethod,
    accountName: parsed.data.accountName,
    accountNumber: parsed.data.accountNumber,
  });
  if (res.error) {
    return NextResponse.json({ error: res.error, payouts: res.payouts }, { status: 400 });
  }
  return NextResponse.json({ payout: res.payout, payouts: res.payouts });
}
