import crypto from "node:crypto";
import { NextResponse } from "next/server";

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

  let payload: {
    data?: {
      id?: string;
      attributes?: {
        type?: string;
        data?: {
          id?: string;
          attributes?: {
            metadata?: Record<string, string>;
          };
        };
      };
    };
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const eventType = payload.data?.attributes?.type;
  if (eventType !== "checkout_session.payment.paid") {
    return NextResponse.json({ received: true, ignored: eventType ?? "unknown" });
  }

  const sessionObj = payload.data?.attributes?.data;
  const paymentRef = sessionObj?.id ?? payload.data?.id ?? "";
  const metadata = sessionObj?.attributes?.metadata ?? {};
  const userId = metadata.user_id;
  const credits = Number.parseInt(metadata.credits ?? "0", 10);

  if (!userId || !Number.isFinite(credits) || credits <= 0) {
    return NextResponse.json({ received: true, skipped: "missing_metadata" });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: "Supabase admin credentials missing." }, { status: 500 });
  }

  const userRes = await fetch(`${supabaseUrl}/auth/v1/admin/users/${userId}`, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    },
  });
  if (!userRes.ok) {
    return NextResponse.json({ error: "Target user not found." }, { status: 404 });
  }

  const userData = (await userRes.json()) as {
    user_metadata?: Record<string, unknown>;
    app_metadata?: Record<string, unknown>;
  };
  const processedPayments = Array.isArray(userData.app_metadata?.processed_paymongo_ids)
    ? (userData.app_metadata?.processed_paymongo_ids as string[])
    : [];

  if (paymentRef && processedPayments.includes(paymentRef)) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const currentCredits =
    typeof userData.user_metadata?.credits_balance === "number"
      ? userData.user_metadata.credits_balance
      : 100;

  await fetch(`${supabaseUrl}/auth/v1/admin/users/${userId}`, {
    method: "PUT",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      user_metadata: {
        ...(userData.user_metadata ?? {}),
        credits_balance: currentCredits + credits,
      },
      app_metadata: {
        ...(userData.app_metadata ?? {}),
        processed_paymongo_ids: [...processedPayments.slice(-49), paymentRef].filter(Boolean),
      },
    }),
  });

  return NextResponse.json({ received: true, credited: credits, userId });
}
