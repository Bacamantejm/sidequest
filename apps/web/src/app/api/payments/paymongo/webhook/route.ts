import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  paymongoWebhookPayloadSchema,
  type CreditPaymongoTopupResult,
} from "@sidequest/shared";
import { getTopUpPackageById } from "@/lib/paymongo";
import { enforceRateLimit } from "@/lib/rate-limit";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_WEBHOOK_AGE_SECONDS = 5 * 60;

function verifyPaymongoSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
): boolean {
  if (!signatureHeader || !webhookSecret) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx === -1 ? [kv.trim(), ""] : [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()];
    }),
  );

  const timestamp = parts.t;
  const candidate = parts.li || parts.te;
  if (!timestamp || !candidate) return false;

  const tsSeconds = Number.parseInt(timestamp, 10);
  if (!Number.isFinite(tsSeconds)) return false;
  const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - tsSeconds);
  if (ageSeconds > MAX_WEBHOOK_AGE_SECONDS) return false;

  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  try {
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(candidate, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const limited = enforceRateLimit(request, "paymongo-webhook", 120, 60 * 1000);
  if (limited) return limited;

  const webhookSecret = process.env.PAYMONGO_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "PAYMONGO_WEBHOOK_SECRET is not configured." },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("paymongo-signature");
  if (!verifyPaymongoSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: "Invalid PayMongo signature." }, { status: 401 });
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = paymongoWebhookPayloadSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  const eventType = parsed.data.data?.attributes?.type;
  if (eventType !== "checkout_session.payment.paid") {
    return NextResponse.json({ received: true, ignored: eventType ?? "unknown" });
  }

  const sessionObj = parsed.data.data?.attributes?.data;
  const paymentRef = (sessionObj?.id ?? parsed.data.data?.id ?? "").trim();
  const metadata = sessionObj?.attributes?.metadata ?? {};
  const userId = (metadata.user_id ?? "").trim();
  const packageId = (metadata.package_id ?? "").trim();
  const pkg = packageId ? getTopUpPackageById(packageId) : undefined;
  const credits = pkg ? pkg.credits : 0;

  if (!paymentRef || !UUID_REGEX.test(userId) || credits <= 0) {
    return NextResponse.json({ received: true, skipped: "missing_or_invalid_metadata" });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: "Supabase admin credentials missing." }, { status: 500 });
  }

  const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/credit_paymongo_topup`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_user_id: userId,
      p_credits: credits,
      p_payment_ref: paymentRef,
      p_package_id: packageId || null,
    }),
  });

  if (!rpcRes.ok) {
    const errText = await rpcRes.text().catch(() => "");
    const status = errText.includes("Target profile not found") ? 404 : 500;
    return NextResponse.json(
      { error: status === 404 ? "Target user not found." : "Failed to credit Treat Jar balance." },
      { status },
    );
  }

  const rows = (await rpcRes.json().catch(() => null)) as CreditPaymongoTopupResult[] | null;
  const result = rows?.[0];
  if (!result) {
    return NextResponse.json({ error: "Unexpected response from crediting RPC." }, { status: 500 });
  }

  if (result.duplicate) {
    return NextResponse.json({ received: true, duplicate: true, newBalance: result.new_balance });
  }

  return NextResponse.json({
    received: true,
    credited: credits,
    userId,
    newBalance: result.new_balance,
  });
}
