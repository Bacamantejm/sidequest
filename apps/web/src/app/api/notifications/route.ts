import { NextResponse } from "next/server";
import { isAdminRole } from "@/lib/demo-auth";
import { getActorFromRequest } from "@/lib/admin-auth";
import { approveDemoAccount, rejectDemoAccount } from "@/lib/demo-store";
import { respondToConnectNotification } from "@/lib/demo-notifications";
import {
  createNotificationAsync,
  listNotificationsForActorAsync,
  markAllNotificationsReadAsync,
  markNotificationReadAsync,
  type NotificationKind,
} from "@/lib/notifications-store";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { runSupabaseAdminUserAction } from "@/lib/supabase/admin-users";
import { getSupportThreadsForActorAsync } from "@/lib/support-chat-store";

export async function GET(request: Request) {
  const user = await getActorFromRequest(request);
  if (!user) {
    return NextResponse.json({ notifications: [], threads: [], supportThreads: [] }, { status: 200 });
  }
  const [snap, supportThreads] = await Promise.all([
    listNotificationsForActorAsync(user),
    getSupportThreadsForActorAsync(user),
  ]);
  return NextResponse.json({
    ...snap,
    supportThreads,
  });
}

export async function POST(request: Request) {
  const user = await getActorFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: {
    action?: string;
    notificationId?: string;
    targetUserId?: string;
    decision?: string;
    kind?: NotificationKind;
    title?: string;
    body?: string;
    href?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (body.action === "emit" && body.targetUserId && body.title && body.body) {
    await createNotificationAsync({
      userId: body.targetUserId,
      kind: body.kind || "system",
      title: body.title,
      body: body.body,
      href: body.href || "/",
      actorName: user.displayName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "respond_approval" && body.targetUserId) {
    if (!isAdminRole(user.role)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    const res = isSupabaseConfigured()
      ? await runSupabaseAdminUserAction(user, {
          action: body.decision === "approved" ? "approve_user" : "reject_user",
          targetUserId: body.targetUserId,
        })
      : body.decision === "approved"
        ? approveDemoAccount(user, body.targetUserId)
        : rejectDemoAccount(user, body.targetUserId);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    const [snap, supportThreads] = await Promise.all([
      listNotificationsForActorAsync(user),
      getSupportThreadsForActorAsync(user),
    ]);
    return NextResponse.json({ ...snap, supportThreads });
  }

  if (body.action === "mark_all_read") {
    await markAllNotificationsReadAsync(user);
    const [snap, supportThreads] = await Promise.all([
      listNotificationsForActorAsync(user),
      getSupportThreadsForActorAsync(user),
    ]);
    return NextResponse.json({ ...snap, supportThreads });
  }

  if (body.action === "mark_read" && body.notificationId) {
    await markNotificationReadAsync(user, body.notificationId);
    const [snap, supportThreads] = await Promise.all([
      listNotificationsForActorAsync(user),
      getSupportThreadsForActorAsync(user),
    ]);
    return NextResponse.json({ ...snap, supportThreads });
  }

  if (
    body.action === "respond_connect" &&
    body.notificationId &&
    (body.decision === "accepted" || body.decision === "declined")
  ) {
    return NextResponse.json({
      ...respondToConnectNotification(user.id, body.notificationId, body.decision),
      supportThreads: await getSupportThreadsForActorAsync(user),
    });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
