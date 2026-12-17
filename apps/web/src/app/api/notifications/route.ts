import { NextResponse } from "next/server";
import { isAdminRole } from "@/lib/demo-auth";
import { getActorFromRequest } from "@/lib/admin-auth";
import {
  approveDemoAccount,
  rejectDemoAccount,
} from "@/lib/demo-store";
import {
  getNotificationsForActor,
  markAllNotificationsRead,
  markNotificationRead,
  respondToConnectNotification,
} from "@/lib/demo-notifications";
import { getSupportThreadsForActor } from "@/lib/support-chat-store";

export async function GET(request: Request) {
  const user = await getActorFromRequest(request);
  if (!user) {
    return NextResponse.json({ notifications: [], threads: [], supportThreads: [] }, { status: 200 });
  }
  const snap = getNotificationsForActor(user);
  return NextResponse.json({
    ...snap,
    supportThreads: getSupportThreadsForActor(user),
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
  };
  try {
    body = (await request.json()) as {
      action?: string;
      notificationId?: string;
      targetUserId?: string;
      decision?: string;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (body.action === "respond_approval" && body.targetUserId) {
    if (!isAdminRole(user.role)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    const res =
      body.decision === "approved"
        ? approveDemoAccount(user, body.targetUserId)
        : rejectDemoAccount(user, body.targetUserId);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    const snap = getNotificationsForActor(user);
    return NextResponse.json({
      ...snap,
      supportThreads: getSupportThreadsForActor(user),
    });
  }

  if (body.action === "mark_all_read") {
    if (isAdminRole(user.role)) {
      return NextResponse.json({
        ...getNotificationsForActor(user),
        supportThreads: getSupportThreadsForActor(user),
      });
    }
    return NextResponse.json({
      ...markAllNotificationsRead(user.id),
      supportThreads: getSupportThreadsForActor(user),
    });
  }

  if (body.action === "mark_read" && body.notificationId) {
    if (isAdminRole(user.role)) {
      return NextResponse.json({
        ...getNotificationsForActor(user),
        supportThreads: getSupportThreadsForActor(user),
      });
    }
    return NextResponse.json({
      ...markNotificationRead(user.id, body.notificationId),
      supportThreads: getSupportThreadsForActor(user),
    });
  }

  if (
    body.action === "respond_connect" &&
    body.notificationId &&
    (body.decision === "accepted" || body.decision === "declined")
  ) {
    return NextResponse.json({
      ...respondToConnectNotification(user.id, body.notificationId, body.decision),
      supportThreads: getSupportThreadsForActor(user),
    });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
