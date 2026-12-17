import { NextResponse } from "next/server";
import { getActorFromRequest } from "@/lib/admin-auth";
import { getTopUpPackageById } from "@/lib/paymongo";

export async function POST(request: Request) {
  const actor = await getActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Please sign in to top up Treat Jar credits." }, { status: 401 });
  }

  const secretKey = process.env.PAYMONGO_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json(
      {
        error:
          "PayMongo is not configured yet. Add PAYMONGO_SECRET_KEY and PAYMONGO_WEBHOOK_SECRET in your Vercel Environment Variables.",
      },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const packageId = typeof body.packageId === "string" ? body.packageId : "";
  const pkg = getTopUpPackageById(packageId);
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
          description: `SideQuest Treat Jar — ${pkg.label}`,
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
