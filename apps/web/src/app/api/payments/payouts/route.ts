import { NextResponse } from "next/server";
import { getActorFromRequest } from "@/lib/admin-auth";
import { isAdminRole } from "@/lib/demo-auth";
import {
  createPayoutRequestAsync,
  getPlatformFeePercentAsync,
  listPayoutRequestsAsync,
  reviewPayoutRequestAsync,
  type PayoutMethod,
} from "@/lib/payout-store";

export async function GET(request: Request) {
  const actor = await getActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (body.action === "review") {
    if (!isAdminRole(actor.role)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    const payoutId = typeof body.payoutId === "string" ? body.payoutId : "";
    const status =
      body.status === "approved" || body.status === "paid" || body.status === "rejected"
        ? body.status
        : null;
    if (!payoutId || !status) {
      return NextResponse.json({ error: "Invalid payout review parameters." }, { status: 400 });
    }
    const res = await reviewPayoutRequestAsync(actor, {
      payoutId,
      status,
      adminNote: typeof body.adminNote === "string" ? body.adminNote : undefined,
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

  const method: PayoutMethod =
    body.payoutMethod === "maya" || body.payoutMethod === "bank" ? body.payoutMethod : "gcash";
  const creditsAmount = typeof body.creditsAmount === "number" ? body.creditsAmount : 0;
  const accountName = typeof body.accountName === "string" ? body.accountName : "";
  const accountNumber = typeof body.accountNumber === "string" ? body.accountNumber : "";

  const res = await createPayoutRequestAsync(actor, {
    creditsAmount,
    payoutMethod: method,
    accountName,
    accountNumber,
  });
  if (res.error) {
    return NextResponse.json({ error: res.error, payouts: res.payouts }, { status: 400 });
  }
  return NextResponse.json({ payout: res.payout, payouts: res.payouts });
}
