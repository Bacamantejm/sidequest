import { NextResponse } from "next/server";
import { DEMO_USER_COOKIE, type DemoUser } from "@/lib/demo-auth";
import { verifyDemoUserCookie } from "@/lib/demo-session";
import { getDemoAccountById } from "@/lib/demo-store";
import {
  getNotificationsSnapshot,
  markAllNotificationsRead,
  markNotificationRead,
  respondToConnectNotification,
} from "@/lib/demo-notifications";

function getDemoUserFromRequest(request: Request): DemoUser | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${DEMO_USER_COOKIE}=([^;]+)`));
  const parsed = verifyDemoUserCookie(match ? decodeURIComponent(match[1]!) : null);
  if (!parsed) return null;
  return getDemoAccountById(parsed.id) ?? parsed;
}

export async function GET(request: Request) {
  const user = getDemoUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ notifications: [], threads: [] }, { status: 200 });
  }
  return NextResponse.json(getNotificationsSnapshot(user.id));
}

export async function POST(request: Request) {
  const user = getDemoUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: { action?: string; notificationId?: string; decision?: string };
  try {
    body = (await request.json()) as {
      action?: string;
      notificationId?: string;
      decision?: string;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (body.action === "mark_all_read") {
    return NextResponse.json(markAllNotificationsRead(user.id));
  }

  if (body.action === "mark_read" && body.notificationId) {
    return NextResponse.json(markNotificationRead(user.id, body.notificationId));
  }

  if (
    body.action === "respond_connect" &&
    body.notificationId &&
    (body.decision === "accepted" || body.decision === "declined")
  ) {
    return NextResponse.json(
      respondToConnectNotification(user.id, body.notificationId, body.decision),
    );
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
