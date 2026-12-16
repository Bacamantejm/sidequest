import { NextResponse } from "next/server";
import { TREAT_SHOP_MAP, type ShopItemId } from "@sidequest/shared";
import { DEMO_USER_COOKIE, type DemoUser } from "@/lib/demo-auth";
import { signDemoUserCookie, verifyDemoUserCookie } from "@/lib/demo-session";
import { getDemoAccountById } from "@/lib/demo-store";
import {
  claimDemoCommunityRefill,
  claimDemoDailyCheckin,
  claimDemoProfileBonus,
  donateDemoCommunityJar,
  equipDemoFrame,
  getDemoWalletSnapshot,
  spendDemoCredits,
  tipDemoHelper,
} from "@/lib/demo-wallet";

function getDemoUserFromRequest(request: Request): DemoUser | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${DEMO_USER_COOKIE}=([^;]+)`));
  const parsed = verifyDemoUserCookie(match ? decodeURIComponent(match[1]!) : null);
  if (!parsed) return null;
  return getDemoAccountById(parsed.id) ?? parsed;
}

function withUpdatedCookie(res: NextResponse, user: DemoUser): NextResponse {
  res.cookies.set(DEMO_USER_COOKIE, signDemoUserCookie(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 604800,
  });
  return res;
}

export async function GET(request: Request) {
  const user = getDemoUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }
  return NextResponse.json({ snapshot: getDemoWalletSnapshot(user) });
}

export async function POST(request: Request) {
  const user = getDemoUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const action = body.action;

  if (action === "checkin") {
    const res = claimDemoDailyCheckin(user);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return withUpdatedCookie(
      NextResponse.json({
        awarded: res.awarded,
        streakCount: res.streakCount,
        snapshot: getDemoWalletSnapshot(res.user),
      }),
      res.user,
    );
  }

  if (action === "complete_profile") {
    const res = claimDemoProfileBonus(user);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return withUpdatedCookie(
      NextResponse.json({ snapshot: getDemoWalletSnapshot(res.user) }),
      res.user,
    );
  }

  if (action === "refill") {
    const res = claimDemoCommunityRefill(user);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return withUpdatedCookie(
      NextResponse.json({ snapshot: getDemoWalletSnapshot(res.user) }),
      res.user,
    );
  }

  if (action === "spend" && typeof body.item === "string" && body.item in TREAT_SHOP_MAP) {
    const res = spendDemoCredits(user, body.item as ShopItemId);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return withUpdatedCookie(
      NextResponse.json({ snapshot: getDemoWalletSnapshot(res.user) }),
      res.user,
    );
  }

  if (action === "equip_frame") {
    const frameId =
      body.frameId === null
        ? null
        : typeof body.frameId === "string" && body.frameId in TREAT_SHOP_MAP
          ? (body.frameId as ShopItemId)
          : undefined;
    if (frameId === undefined) {
      return NextResponse.json({ error: "Invalid frame selection." }, { status: 400 });
    }
    const res = equipDemoFrame(user, frameId);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ snapshot: getDemoWalletSnapshot(res.user) });
  }

  if (action === "donate") {
    const res = donateDemoCommunityJar(user, Number(body.amount));
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return withUpdatedCookie(
      NextResponse.json({ snapshot: getDemoWalletSnapshot(res.user) }),
      res.user,
    );
  }

  if (action === "tip") {
    const recipient = typeof body.recipient === "string" ? body.recipient : "";
    const amount = Number(body.amount);
    const res = tipDemoHelper(user, recipient, amount);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return withUpdatedCookie(
      NextResponse.json({ snapshot: getDemoWalletSnapshot(res.user) }),
      res.user,
    );
  }

  return NextResponse.json({ error: "Unknown wallet action." }, { status: 400 });
}
