import { NextResponse } from "next/server";
import { supportChatActionSchema } from "@sidequest/shared";
import { isAdminRole } from "@/lib/demo-auth";
import { getActorFromRequest } from "@/lib/admin-auth";
import { listAllDemoAccounts } from "@/lib/demo-store";
import { enforceRateLimit } from "@/lib/rate-limit";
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

  const limited = enforceRateLimit(request, "support-chat-get", 90, 60 * 1000, user.id);
  if (limited) return limited;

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

  const limited = enforceRateLimit(request, "support-chat-post", 40, 60 * 1000, user.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = supportChatActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Unsupported support chat action." },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (data.action === "send") {
    const res = await sendSupportMessageAsync(user, {
      threadId: data.threadId,
      targetUserId: data.targetUserId,
      subject: data.subject,
      content: data.content,
    });
    if (res.error) {
      return NextResponse.json({ error: res.error, threads: res.threads }, { status: 400 });
    }
    return NextResponse.json({ threads: res.threads, activeThreadId: res.thread?.id });
  }

  if (data.action === "mark_read") {
    return NextResponse.json({ threads: await markSupportThreadReadAsync(user, data.threadId) });
  }

  if (data.action === "mark_unread") {
    return NextResponse.json({ threads: await markSupportThreadUnreadAsync(user, data.threadId) });
  }

  if (data.action === "toggle_archive") {
    return NextResponse.json({
      threads: await toggleSupportThreadArchiveAsync(user, data.threadId),
    });
  }

  if (data.action === "toggle_mute") {
    return NextResponse.json({ threads: await toggleSupportThreadMuteAsync(user, data.threadId) });
  }

  if (data.action === "delete_thread") {
    return NextResponse.json({ threads: await deleteSupportThreadAsync(user, data.threadId) });
  }

  return NextResponse.json({
    threads: await setSupportThreadStatusAsync(user, data.threadId, data.status),
  });
}
