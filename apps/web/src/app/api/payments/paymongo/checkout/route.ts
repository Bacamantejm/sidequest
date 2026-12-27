import { NextResponse } from "next/server";
import { paymongoCheckoutSchema } from "@sidequest/shared";
import { getActorFromRequest } from "@/lib/admin-auth";
import { getTopUpPackageById } from "@/lib/paymongo";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const actor = await getActorFromRequest(request);
  if (!actor) {
    return NextResponse.json(
      { error: "Please sign in to top up Treat Jar credits." },
      { status: 401 },
    );
  }

  const limited = enforceRateLimit(request, "paymongo-checkout", 10, 5 * 60 * 1000, actor.id);
  if (limited) return limited;

  const secretKey = process.env.PAYMONGO_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json(
      {
        error:
          "Real-money GCash and Maya top-ups are not activated yet. Please contact Admin Support or check back soon.",
      },
      { status: 503 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = paymongoCheckoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid top-up package selected." },
      { status: 400 },
    );
  }

  const pkg = getTopUpPackageById(parsed.data.packageId);
  if (!pkg) {
    return NextResponse.json({ error: "Invalid top-up package selected." }, { status: 400 });
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || new URL(request.url).origin;
  const basicAuth = Buffer.from(`${secretKey}:`).toString("base64");

  const paymongoRes = await fetch("https://api.paymongo.com/v1/checkout_sessions", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      data: {
        attributes: {
          send_email_receipt: true,
          show_description: true,
          show_line_items: true,
          description: `SideQuest Treat Jar: ${pkg.label}`,
          payment_method_types: ["gcash", "paymaya", "grab_pay", "card"],
          line_items: [
            {
              currency: "PHP",
              amount: pkg.amountCentavos,
              name: pkg.label,
              quantity: 1,
              description:
                pkg.bonusCredits > 0
                  ? `Includes +${pkg.bonusCredits} bonus credits`
                  : "Instant Treat Jar credit refill",
            },
          ],
          success_url: `${origin}/wallet?topup=success&pkg=${encodeURIComponent(pkg.id)}`,
          cancel_url: `${origin}/wallet?topup=cancelled`,
          metadata: {
            user_id: actor.id,
            user_email: actor.email,
            package_id: pkg.id,
            credits: String(pkg.credits),
          },
        },
      },
    }),
  });

  const json = (await paymongoRes.json().catch(() => null)) as {
    data?: { id?: string; attributes?: { checkout_url?: string } };
    errors?: { detail?: string }[];
  } | null;

  if (!paymongoRes.ok || !json?.data?.attributes?.checkout_url) {
    return NextResponse.json(
      {
        error:
          json?.errors?.[0]?.detail || "Unable to create PayMongo checkout session right now.",
      },
      { status: 502 },
    );
  }

  return NextResponse.json({
    sessionId: json.data.id,
    checkoutUrl: json.data.attributes.checkout_url,
  });
}
