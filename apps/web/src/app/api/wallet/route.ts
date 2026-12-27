import { NextResponse } from "next/server";
import { walletActionSchema } from "@sidequest/shared";
import { DEMO_USER_COOKIE, type DemoUser } from "@/lib/demo-auth";
import { getActorFromRequest } from "@/lib/admin-auth";
import { signDemoUserCookie } from "@/lib/demo-session";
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
import { enforceRateLimit } from "@/lib/rate-limit";
import { getWalletSnapshotAsync, syncSupabaseWalletState } from "@/lib/wallet-sync";

function withUpdatedCookie(res: NextResponse, user: DemoUser): NextResponse {
  if (process.env.NEXT_PUBLIC_DEMO_AUTH === "true") {
    res.cookies.set(DEMO_USER_COOKIE, signDemoUserCookie(user), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 604800,
    });
  }
  return res;
}

export async function GET(request: Request) {
  const user = await getActorFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const limited = enforceRateLimit(request, "wallet-get", 60, 60 * 1000, user.id);
  if (limited) return limited;

  return NextResponse.json({ snapshot: await getWalletSnapshotAsync(user) });
}

export async function POST(request: Request) {
  const user = await getActorFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const limited = enforceRateLimit(request, "wallet-post", 30, 60 * 1000, user.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = walletActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid wallet action." },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (data.action === "checkin") {
    const res = claimDemoDailyCheckin(user);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    await syncSupabaseWalletState(res.user.id, { creditsBalance: res.user.creditsBalance });
    return withUpdatedCookie(
      NextResponse.json({
        awarded: res.awarded,
        streakCount: res.streakCount,
        snapshot: await getWalletSnapshotAsync(res.user),
      }),
      res.user,
    );
  }

  if (data.action === "complete_profile") {
    const res = claimDemoProfileBonus(user);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    await syncSupabaseWalletState(res.user.id, { creditsBalance: res.user.creditsBalance });
    return withUpdatedCookie(
      NextResponse.json({ snapshot: await getWalletSnapshotAsync(res.user) }),
      res.user,
    );
  }

  if (data.action === "refill") {
    const res = claimDemoCommunityRefill(user);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    await syncSupabaseWalletState(res.user.id, { creditsBalance: res.user.creditsBalance });
    return withUpdatedCookie(
      NextResponse.json({ snapshot: await getWalletSnapshotAsync(res.user) }),
      res.user,
    );
  }

  if (data.action === "spend") {
    const res = spendDemoCredits(user, data.item);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    const localSnap = getDemoWalletSnapshot(res.user);
    await syncSupabaseWalletState(res.user.id, {
      creditsBalance: res.user.creditsBalance,
      ownedItems: localSnap.ownedItems,
      equippedFrame: localSnap.equippedFrame,
      streakFreezes: localSnap.streakFreezes,
    });
    return withUpdatedCookie(
      NextResponse.json({ snapshot: await getWalletSnapshotAsync(res.user) }),
      res.user,
    );
  }

  if (data.action === "equip_frame") {
    const currentSnap = await getWalletSnapshotAsync(user);
    if (data.frameId !== null && !currentSnap.ownedItems.includes(data.frameId)) {
      return NextResponse.json(
        { error: "Purchase this frame first to equip it." },
        { status: 400 },
      );
    }
    equipDemoFrame(user, data.frameId);
    await syncSupabaseWalletState(user.id, {
      equippedFrame: data.frameId,
      ownedItems: currentSnap.ownedItems,
    });
    return NextResponse.json({ snapshot: { ...currentSnap, equippedFrame: data.frameId } });
  }

  if (data.action === "donate") {
    const res = donateDemoCommunityJar(user, data.amount);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    await syncSupabaseWalletState(res.user.id, { creditsBalance: res.user.creditsBalance });
    return withUpdatedCookie(
      NextResponse.json({ snapshot: await getWalletSnapshotAsync(res.user) }),
      res.user,
    );
  }

  const res = tipDemoHelper(user, data.recipient, data.amount);
  if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
  await syncSupabaseWalletState(res.user.id, { creditsBalance: res.user.creditsBalance });
  return withUpdatedCookie(
    NextResponse.json({ snapshot: await getWalletSnapshotAsync(res.user) }),
    res.user,
  );
}
