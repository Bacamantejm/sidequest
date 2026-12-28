import { NextResponse } from "next/server";
import { notificationActionSchema } from "@sidequest/shared";
import { isAdminRole, isModeratorOrAdminRole } from "@/lib/demo-auth";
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
import { enforceRateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { runSupabaseAdminUserAction } from "@/lib/supabase/admin-users";
import { getSupportThreadsForActorAsync } from "@/lib/support-chat-store";

const USER_ALLOWED_EMIT_KINDS = new Set<NotificationKind>([
  "quest_apply",
  "safe_talk",
  "help_me_now",
]);

export async function GET(request: Request) {
  const user = await getActorFromRequest(request);
  if (!user) {
    return NextResponse.json({ notifications: [], threads: [], supportThreads: [] }, { status: 200 });
  }

  const limited = enforceRateLimit(request, "notifications-get", 120, 60 * 1000, user.id);
  if (limited) return limited;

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

  const limited = enforceRateLimit(request, "notifications-post", 40, 60 * 1000, user.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = notificationActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Unsupported action." },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (data.action === "emit") {
    if (!isModeratorOrAdminRole(user.role) && !USER_ALLOWED_EMIT_KINDS.has(data.kind)) {
      return NextResponse.json(
        { error: "Forbidden: You cannot send this type of notification." },
        { status: 403 },
      );
    }
    await createNotificationAsync({
      userId: data.targetUserId,
      kind: data.kind,
      title: data.title,
      body: data.body,
      href: data.href || "/",
      actorName: user.displayName,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "respond_approval") {
    if (!isAdminRole(user.role)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    const res = isSupabaseConfigured()
      ? await runSupabaseAdminUserAction(user, {
          action: data.decision === "approved" ? "approve_user" : "reject_user",
          targetUserId: data.targetUserId,
        })
      : data.decision === "approved"
        ? approveDemoAccount(user, data.targetUserId)
        : rejectDemoAccount(user, data.targetUserId);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    const [snap, supportThreads] = await Promise.all([
      listNotificationsForActorAsync(user),
      getSupportThreadsForActorAsync(user),
    ]);
    return NextResponse.json({ ...snap, supportThreads });
  }

  if (data.action === "mark_all_read") {
    await markAllNotificationsReadAsync(user);
    const [snap, supportThreads] = await Promise.all([
      listNotificationsForActorAsync(user),
      getSupportThreadsForActorAsync(user),
    ]);
    return NextResponse.json({ ...snap, supportThreads });
  }

  if (data.action === "mark_read") {
    await markNotificationReadAsync(user, data.notificationId);
    const [snap, supportThreads] = await Promise.all([
      listNotificationsForActorAsync(user),
      getSupportThreadsForActorAsync(user),
    ]);
    return NextResponse.json({ ...snap, supportThreads });
  }

  return NextResponse.json({
    ...respondToConnectNotification(user.id, data.notificationId, data.decision),
    supportThreads: await getSupportThreadsForActorAsync(user),
  });
}
