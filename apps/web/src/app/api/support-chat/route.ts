import { NextResponse } from "next/server";
import { isAdminRole } from "@/lib/demo-auth";
import { getActorFromRequest } from "@/lib/admin-auth";
import { listAllDemoAccounts } from "@/lib/demo-store";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listSupabaseAdminUsers } from "@/lib/supabase/admin-users";
import {
  deleteSupportThreadAsync,
  getSupportThreadsForActorAsync,
  markSupportThreadReadAsync,
  markSupportThreadUnreadAsync,
  sendSupportMessageAsync,
  setSupportThreadStatusAsync,
  toggleSupportThreadArchiveAsync,
  toggleSupportThreadMuteAsync,
} from "@/lib/support-chat-store";

export async function GET(request: Request) {
  const user = await getActorFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const allAccounts = isSupabaseConfigured()
    ? await listSupabaseAdminUsers()
    : listAllDemoAccounts();
  return NextResponse.json({
    threads: await getSupportThreadsForActorAsync(user),
    directory: isAdminRole(user.role)
      ? allAccounts.filter((u) => u.id !== user.id)
      : [],
  });
}

export async function POST(request: Request) {
  const user = await getActorFromRequest(request);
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
    const res = await sendSupportMessageAsync(user, {
      threadId: typeof body.threadId === "string" ? body.threadId : undefined,
      targetUserId: typeof body.targetUserId === "string" ? body.targetUserId : undefined,
      subject: typeof body.subject === "string" ? body.subject : undefined,
      content: typeof body.content === "string" ? body.content : "",
    });
    if (res.error) {
      return NextResponse.json({ error: res.error, threads: res.threads }, { status: 400 });
    }
    return NextResponse.json({ threads: res.threads, activeThreadId: res.thread?.id });
  }

  if (action === "mark_read" && typeof body.threadId === "string") {
    return NextResponse.json({ threads: await markSupportThreadReadAsync(user, body.threadId) });
  }

  if (action === "mark_unread" && typeof body.threadId === "string") {
    return NextResponse.json({ threads: await markSupportThreadUnreadAsync(user, body.threadId) });
  }

  if (action === "toggle_archive" && typeof body.threadId === "string") {
    return NextResponse.json({
      threads: await toggleSupportThreadArchiveAsync(user, body.threadId),
    });
  }

  if (action === "toggle_mute" && typeof body.threadId === "string") {
    return NextResponse.json({ threads: await toggleSupportThreadMuteAsync(user, body.threadId) });
  }

  if (action === "delete_thread" && typeof body.threadId === "string") {
    return NextResponse.json({ threads: await deleteSupportThreadAsync(user, body.threadId) });
  }

  if (
    action === "set_status" &&
    typeof body.threadId === "string" &&
    (body.status === "open" || body.status === "resolved")
  ) {
    return NextResponse.json({
      threads: await setSupportThreadStatusAsync(user, body.threadId, body.status),
    });
  }

  return NextResponse.json({ error: "Unsupported support chat action." }, { status: 400 });
}
