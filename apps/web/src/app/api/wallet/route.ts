import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  TREAT_SHOP_MAP,
  walletActionSchema,
  type AtomicWalletBalanceResult,
  type CreditLedgerEntryType,
} from "@sidequest/shared";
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
import { getSupabaseServiceConfig, sbRest, sbRpc } from "@/lib/supabase/service-rest";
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
  const cfg = getSupabaseServiceConfig();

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
    const item = TREAT_SHOP_MAP[data.item];
    if (!item) {
      return NextResponse.json({ error: "Shop item not found." }, { status: 400 });
    }

    if (cfg) {
      const currentSnap = await getWalletSnapshotAsync(user);
      if (!item.consumable && currentSnap.ownedItems.includes(item.id)) {
        return NextResponse.json({ error: `You already own ${item.name}.` }, { status: 400 });
      }
      if (item.id === "streak_freeze" && currentSnap.streakFreezes >= 2) {
        return NextResponse.json(
          { error: "You already have the maximum of 2 Streak Freezes." },
          { status: 400 },
        );
      }

      const entryType: CreditLedgerEntryType =
        item.id === "streak_freeze"
          ? "streak_freeze"
          : item.category === "boosts"
            ? "boost_purchase"
            : "cosmetic_purchase";

      const rpcRes = await sbRpc<AtomicWalletBalanceResult[]>(cfg, "wallet_spend_atomic", {
        p_user_id: user.id,
        p_entry_type: entryType,
        p_cost: item.cost,
        p_description: `Purchased ${item.name}`,
        p_item_id: item.id,
        p_idempotency_key: `spend:${user.id}:${item.id}:${crypto.randomUUID()}`,
      });
      if (!rpcRes.ok) {
        return NextResponse.json({ error: "Unable to complete purchase right now." }, { status: 500 });
      }
      const outcome = rpcRes.data?.[0];
      if (!outcome?.ok) {
        return NextResponse.json(
          { error: outcome?.error_message || "Insufficient Treat Jar credits." },
          { status: 400 },
        );
      }

      const nextOwned = item.consumable
        ? currentSnap.ownedItems
        : Array.from(new Set([...currentSnap.ownedItems, item.id]));
      const nextFrame = !item.consumable && item.frameClass ? item.id : currentSnap.equippedFrame;
      const nextFreezes =
        item.id === "streak_freeze" ? Math.min(2, currentSnap.streakFreezes + 1) : currentSnap.streakFreezes;

      spendDemoCredits({ ...user, creditsBalance: currentSnap.balance }, data.item);
      await syncSupabaseWalletState(user.id, {
        ownedItems: nextOwned,
        equippedFrame: nextFrame,
        streakFreezes: nextFreezes,
      });

      const updatedSnap = await getWalletSnapshotAsync({
        ...user,
        creditsBalance: outcome.new_balance,
      });
      return NextResponse.json({
        snapshot: {
          ...updatedSnap,
          balance: outcome.new_balance,
          ownedItems: nextOwned,
          equippedFrame: nextFrame,
          streakFreezes: nextFreezes,
        },
      });
    }

    const res = spendDemoCredits(user, data.item);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return withUpdatedCookie(
      NextResponse.json({ snapshot: getDemoWalletSnapshot(res.user) }),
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
    if (cfg) {
      const rpcRes = await sbRpc<AtomicWalletBalanceResult[]>(cfg, "wallet_donate_atomic", {
        p_user_id: user.id,
        p_amount: data.amount,
        p_idempotency_key: `donate:${user.id}:${crypto.randomUUID()}`,
      });
      if (!rpcRes.ok) {
        return NextResponse.json({ error: "Unable to process donation right now." }, { status: 500 });
      }
      const outcome = rpcRes.data?.[0];
      if (!outcome?.ok) {
        return NextResponse.json(
          { error: outcome?.error_message || "Insufficient Treat Jar credits." },
          { status: 400 },
        );
      }
      const updatedSnap = await getWalletSnapshotAsync({
        ...user,
        creditsBalance: outcome.new_balance,
      });
      return NextResponse.json({ snapshot: { ...updatedSnap, balance: outcome.new_balance } });
    }

    const res = donateDemoCommunityJar(user, data.amount);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return withUpdatedCookie(
      NextResponse.json({ snapshot: getDemoWalletSnapshot(res.user) }),
      res.user,
    );
  }

  if (cfg) {
    const cleanUsername = data.recipient.trim().replace(/^@/, "").toLowerCase();
    const { data: recipients } = await sbRest<{ id: string }[]>(
      cfg,
      `profiles?username=eq.${encodeURIComponent(cleanUsername)}&select=id&limit=1`,
    );
    const recipientId = recipients?.[0]?.id;
    if (!recipientId) {
      return NextResponse.json(
        { error: `Helper @${cleanUsername} not found.` },
        { status: 404 },
      );
    }

    const rpcRes = await sbRpc<AtomicWalletBalanceResult[]>(cfg, "wallet_tip_atomic", {
      p_sender_id: user.id,
      p_recipient_id: recipientId,
      p_amount: data.amount,
      p_idempotency_key: crypto.randomUUID(),
    });
    if (!rpcRes.ok) {
      return NextResponse.json({ error: "Unable to send tip right now." }, { status: 500 });
    }
    const outcome = rpcRes.data?.[0];
    if (!outcome?.ok) {
      return NextResponse.json(
        { error: outcome?.error_message || "Unable to send tip." },
        { status: 400 },
      );
    }
    const updatedSnap = await getWalletSnapshotAsync({
      ...user,
      creditsBalance: outcome.new_balance,
    });
    return NextResponse.json({ snapshot: { ...updatedSnap, balance: outcome.new_balance } });
  }

  const res = tipDemoHelper(user, data.recipient, data.amount);
  if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
  return withUpdatedCookie(
    NextResponse.json({ snapshot: getDemoWalletSnapshot(res.user) }),
    res.user,
  );
}
