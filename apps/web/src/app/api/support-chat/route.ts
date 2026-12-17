import { NextResponse } from "next/server";
import { DEMO_USER_COOKIE, isAdminRole, type DemoUser } from "@/lib/demo-auth";
import { verifyDemoUserCookie } from "@/lib/demo-session";
import { getDemoAccountById, listAllDemoAccounts } from "@/lib/demo-store";
import {
  deleteSupportThread,
  getSupportThreadsForActor,
  markSupportThreadRead,
  markSupportThreadUnread,
  sendSupportMessage,
  setSupportThreadStatus,
  toggleSupportThreadArchive,
  toggleSupportThreadMute,
} from "@/lib/support-chat-store";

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
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  return NextResponse.json({
    threads: getSupportThreadsForActor(user),
    directory: isAdminRole(user.role)
      ? listAllDemoAccounts().filter((u) => u.id !== user.id)
      : [],
  });
}

export async function POST(request: Request) {
  const user = getDemoUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const action = body.action;

  if (action === "send") {
    const res = sendSupportMessage(user, {
      threadId: typeof body.threadId === "string" ? body.threadId : undefined,
      targetUserId: typeof body.targetUserId === "string" ? body.targetUserId : undefined,
      subject: typeof body.subject === "string" ? body.subject : undefined,
      content: typeof body.content === "string" ? body.content : "",
    });
    if (res.error) {
      return NextResponse.json({ error: res.error, threads: res.threads }, { status: 400 });
    }
    return NextResponse.json({ threads: res.threads, activeThreadId: res.activeThreadId });
  }

  if (action === "mark_read" && typeof body.threadId === "string") {
    return NextResponse.json({ threads: markSupportThreadRead(user, body.threadId) });
  }

  if (action === "mark_unread" && typeof body.threadId === "string") {
    return NextResponse.json({ threads: markSupportThreadUnread(user, body.threadId) });
  }

  if (action === "toggle_archive" && typeof body.threadId === "string") {
    return NextResponse.json({ threads: toggleSupportThreadArchive(user, body.threadId) });
  }

  if (action === "toggle_mute" && typeof body.threadId === "string") {
    return NextResponse.json({ threads: toggleSupportThreadMute(user, body.threadId) });
  }

  if (action === "delete_thread" && typeof body.threadId === "string") {
    return NextResponse.json({ threads: deleteSupportThread(user, body.threadId) });
  }

  if (
    action === "set_status" &&
    typeof body.threadId === "string" &&
    (body.status === "open" || body.status === "resolved")
  ) {
    return NextResponse.json({
      threads: setSupportThreadStatus(user, body.threadId, body.status),
    });
  }

  return NextResponse.json({ error: "Unsupported support chat action." }, { status: 400 });
}
