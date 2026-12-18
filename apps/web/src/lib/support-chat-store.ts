import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { isAdminRole, type DemoUser, type UserRole } from "@/lib/demo-auth";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listSupabaseAdminUsers } from "@/lib/supabase/admin-users";
import { getSupabaseServiceConfig, sbRest } from "@/lib/supabase/service-rest";
import { listAllDemoAccounts } from "@/lib/demo-store";

export interface SupportMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  content: string;
  createdAt: string;
}

export interface SupportThread {
  id: string;
  userId: string;
  userName: string;
  userUsername: string;
  userEmail: string;
  subject: string;
  status: "open" | "resolved";
  unreadByAdmin: boolean;
  unreadByUser: boolean;
  archived?: boolean;
  muted?: boolean;
  updatedAt: string;
  messages: SupportMessage[];
}

const PRIMARY_PATH = path.join(process.cwd(), ".demo-support-chat.json");
const FALLBACK_PATH = path.join(os.tmpdir(), "sidequest-demo-support-chat.json");

function getReadablePath(): string | null {
  if (fs.existsSync(PRIMARY_PATH)) return PRIMARY_PATH;
  if (fs.existsSync(FALLBACK_PATH)) return FALLBACK_PATH;
  return null;
}

function readThreads(): SupportThread[] {
  const filePath = getReadablePath();
  if (!filePath) return seedDefaultThreads();
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (!Array.isArray(raw) || raw.length === 0) return seedDefaultThreads();
    return raw as SupportThread[];
  } catch {
    return seedDefaultThreads();
  }
}

function writeThreads(threads: SupportThread[]): void {
  const json = JSON.stringify(threads, null, 2);
  try {
    fs.writeFileSync(PRIMARY_PATH, json, "utf8");
  } catch {
    fs.writeFileSync(FALLBACK_PATH, json, "utf8");
  }
}

function seedDefaultThreads(): SupportThread[] {
  if (isSupabaseConfigured()) {
    return [];
  }
  const now = Date.now();
  const seeded: SupportThread[] = [
    {
      id: "support-kai",
      userId: "11111111-1111-1111-1111-111111111111",
      userName: "Kai Santos",
      userUsername: "kai_roamer",
      userEmail: "kai@campus.edu",
      subject: "Account & Quest Support",
      status: "open",
      unreadByAdmin: true,
      unreadByUser: false,
      updatedAt: new Date(now - 6 * 60 * 1000).toISOString(),
      messages: [
        {
          id: "msg-kai-1",
          threadId: "support-kai",
          senderId: "11111111-1111-1111-1111-111111111111",
          senderName: "Kai Santos",
          senderRole: "user",
          content:
            "Hi Admin! Just checking if my campus verification badge is synced for Team-Up Quests.",
          createdAt: new Date(now - 6 * 60 * 1000).toISOString(),
        },
      ],
    },
    {
      id: "support-mikaela",
      userId: "22222222-2222-2222-2222-222222222222",
      userName: "Mikaela Tan",
      userUsername: "mika_draws",
      userEmail: "mikaela@campus.edu",
      subject: "Escrow Inquiry",
      status: "open",
      unreadByAdmin: false,
      unreadByUser: false,
      updatedAt: new Date(now - 55 * 60 * 1000).toISOString(),
      messages: [
        {
          id: "msg-mika-1",
          threadId: "support-mikaela",
          senderId: "22222222-2222-2222-2222-222222222222",
          senderName: "Mikaela Tan",
          senderRole: "user",
          content: "Thank you for approving my art quest earlier!",
          createdAt: new Date(now - 55 * 60 * 1000).toISOString(),
        },
      ],
    },
  ];
  writeThreads(seeded);
  return seeded;
}

export function getSupportThreadsForActor(actor: DemoUser): SupportThread[] {
  const threads = readThreads();
  const visible = isAdminRole(actor.role)
    ? threads
    : threads.filter((t) => t.userId === actor.id);
  return [...visible].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export function sendSupportMessage(
  actor: DemoUser,
  input: { threadId?: string; targetUserId?: string; subject?: string; content: string },
): { threads: SupportThread[]; activeThreadId?: string; error?: string } {
  const clean = input.content.trim();
  if (!clean) {
    return { threads: getSupportThreadsForActor(actor), error: "Message cannot be empty." };
  }

  const threads = readThreads();
  const actorIsAdmin = isAdminRole(actor.role);
  let thread: SupportThread | undefined;

  if (input.threadId) {
    thread = threads.find((t) => t.id === input.threadId);
    if (thread && !actorIsAdmin && thread.userId !== actor.id) {
      return { threads: getSupportThreadsForActor(actor), error: "Forbidden." };
    }
  }

  if (!thread) {
    const targetUser =
      actorIsAdmin && input.targetUserId
        ? listAllDemoAccounts().find((u) => u.id === input.targetUserId)
        : actor;

    if (!targetUser) {
      return { threads: getSupportThreadsForActor(actor), error: "Target user not found." };
    }

    thread = threads.find((t) => t.userId === targetUser.id);
    if (!thread) {
      thread = {
        id: `support-${targetUser.id}`,
        userId: targetUser.id,
        userName: targetUser.displayName,
        userUsername: targetUser.username,
        userEmail: targetUser.email,
        subject: input.subject?.trim() || "Direct Admin Support",
        status: "open",
        unreadByAdmin: false,
        unreadByUser: false,
        updatedAt: new Date().toISOString(),
        messages: [],
      };
      threads.unshift(thread);
    }
  }

  const lastMsg = thread.messages[thread.messages.length - 1];
  if (!actorIsAdmin && lastMsg?.senderRole === "user") {
    return {
      threads: getSupportThreadsForActor(actor),
      error: "Please wait for an Admin reply before sending another message.",
    };
  }

  const nowIso = new Date().toISOString();
  thread.messages.push({
    id: crypto.randomUUID(),
    threadId: thread.id,
    senderId: actor.id,
    senderName: actor.displayName,
    senderRole: actor.role,
    content: clean,
    createdAt: nowIso,
  });
  thread.status = "open";
  thread.updatedAt = nowIso;
  if (actorIsAdmin) {
    thread.unreadByUser = true;
    thread.unreadByAdmin = false;
  } else {
    thread.unreadByAdmin = true;
    thread.unreadByUser = false;
  }

  writeThreads(threads);
  return { threads: getSupportThreadsForActor(actor), activeThreadId: thread.id };
}

export function markSupportThreadRead(actor: DemoUser, threadId: string): SupportThread[] {
  const threads = readThreads();
  const actorIsAdmin = isAdminRole(actor.role);
  const thread = threads.find((t) => t.id === threadId);
  if (thread) {
    if (actorIsAdmin) {
      thread.unreadByAdmin = false;
    } else if (thread.userId === actor.id) {
      thread.unreadByUser = false;
    }
    writeThreads(threads);
  }
  return getSupportThreadsForActor(actor);
}

export function setSupportThreadStatus(
  actor: DemoUser,
  threadId: string,
  status: "open" | "resolved",
): SupportThread[] {
  if (!isAdminRole(actor.role)) return getSupportThreadsForActor(actor);
  const threads = readThreads();
  const thread = threads.find((t) => t.id === threadId);
  if (thread) {
    thread.status = status;
    writeThreads(threads);
  }
  return getSupportThreadsForActor(actor);
}

export function markSupportThreadUnread(actor: DemoUser, threadId: string): SupportThread[] {
  const threads = readThreads();
  const actorIsAdmin = isAdminRole(actor.role);
  const thread = threads.find((t) => t.id === threadId);
  if (thread) {
    if (actorIsAdmin) {
      thread.unreadByAdmin = true;
    } else if (thread.userId === actor.id) {
      thread.unreadByUser = true;
    }
    writeThreads(threads);
  }
  return getSupportThreadsForActor(actor);
}

export function toggleSupportThreadArchive(actor: DemoUser, threadId: string): SupportThread[] {
  const threads = readThreads();
  const actorIsAdmin = isAdminRole(actor.role);
  const thread = threads.find((t) => t.id === threadId);
  if (thread && (actorIsAdmin || thread.userId === actor.id)) {
    thread.archived = !thread.archived;
    writeThreads(threads);
  }
  return getSupportThreadsForActor(actor);
}

export function toggleSupportThreadMute(actor: DemoUser, threadId: string): SupportThread[] {
  const threads = readThreads();
  const actorIsAdmin = isAdminRole(actor.role);
  const thread = threads.find((t) => t.id === threadId);
  if (thread && (actorIsAdmin || thread.userId === actor.id)) {
    thread.muted = !thread.muted;
    writeThreads(threads);
  }
  return getSupportThreadsForActor(actor);
}

export function deleteSupportThread(actor: DemoUser, threadId: string): SupportThread[] {
  const threads = readThreads();
  const actorIsAdmin = isAdminRole(actor.role);
  const filtered = threads.filter((t) => {
    if (t.id !== threadId) return true;
    return !(actorIsAdmin || t.userId === actor.id);
  });
  writeThreads(filtered);
  return getSupportThreadsForActor(actor);
}

// ----------------------------------------------------------------------------
// PostgreSQL-backed Support Chat (when Supabase is configured)
// ----------------------------------------------------------------------------

interface DbThreadRow {
  id: string;
  user_id: string;
  user_name: string;
  user_username: string;
  user_email: string;
  subject: string;
  status: "open" | "resolved";
  unread_by_admin: boolean;
  unread_by_user: boolean;
  archived: boolean;
  muted: boolean;
  updated_at: string;
}

interface DbMessageRow {
  id: string;
  thread_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: UserRole;
  content: string;
  created_at: string;
}

export async function getSupportThreadsForActorAsync(actor: DemoUser): Promise<SupportThread[]> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return getSupportThreadsForActor(actor);

  const filter = isAdminRole(actor.role) ? "" : `user_id=eq.${encodeURIComponent(actor.id)}&`;
  const { data: threadRows } = await sbRest<DbThreadRow[]>(
    cfg,
    `support_threads?${filter}select=*&order=updated_at.desc`,
  );
  if (!threadRows || threadRows.length === 0) return [];

  const threadIds = threadRows.map((t) => `"${t.id.replace(/"/g, "")}"`).join(",");
  const { data: msgRows } = await sbRest<DbMessageRow[]>(
    cfg,
    `support_messages?thread_id=in.(${encodeURIComponent(threadIds)})&select=*&order=created_at.asc`,
  );

  const msgMap = new Map<string, SupportMessage[]>();
  for (const m of msgRows ?? []) {
    const list = msgMap.get(m.thread_id) ?? [];
    list.push({
      id: m.id,
      threadId: m.thread_id,
      senderId: m.sender_id,
      senderName: m.sender_name,
      senderRole: m.sender_role,
      content: m.content,
      createdAt: m.created_at,
    });
    msgMap.set(m.thread_id, list);
  }

  return threadRows.map((t) => ({
    id: t.id,
    userId: t.user_id,
    userName: t.user_name,
    userUsername: t.user_username,
    userEmail: t.user_email,
    subject: t.subject,
    status: t.status,
    unreadByAdmin: t.unread_by_admin,
    unreadByUser: t.unread_by_user,
    archived: t.archived,
    muted: t.muted,
    updatedAt: t.updated_at,
    messages: msgMap.get(t.id) ?? [],
  }));
}

export async function sendSupportMessageAsync(
  actor: DemoUser,
  input: { threadId?: string; targetUserId?: string; subject?: string; content: string },
): Promise<{ thread?: SupportThread; threads: SupportThread[]; error?: string }> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return sendSupportMessage(actor, input);

  const content = input.content.trim();
  if (!content) {
    return { threads: await getSupportThreadsForActorAsync(actor), error: "Message cannot be empty." };
  }

  const actorIsAdmin = isAdminRole(actor.role);
  const nowIso = new Date().toISOString();

  let threadId = input.threadId;
  let existingThread: DbThreadRow | undefined;

  if (threadId) {
    const { data } = await sbRest<DbThreadRow[]>(
      cfg,
      `support_threads?id=eq.${encodeURIComponent(threadId)}&select=*`,
    );
    existingThread = data?.[0];
  } else if (actorIsAdmin && input.targetUserId) {
    const { data } = await sbRest<DbThreadRow[]>(
      cfg,
      `support_threads?user_id=eq.${encodeURIComponent(input.targetUserId)}&select=*`,
    );
    existingThread = data?.[0];
    threadId = existingThread?.id;
  } else if (!actorIsAdmin) {
    const { data } = await sbRest<DbThreadRow[]>(
      cfg,
      `support_threads?user_id=eq.${encodeURIComponent(actor.id)}&select=*`,
    );
    existingThread = data?.[0];
    threadId = existingThread?.id;
  }

  if (!existingThread) {
    let targetUser: { id: string; displayName: string; username: string; email: string } = actor;
    if (actorIsAdmin && input.targetUserId) {
      const users = await listSupabaseAdminUsers();
      const found = users.find((u) => u.id === input.targetUserId);
      if (!found) {
        return { threads: await getSupportThreadsForActorAsync(actor), error: "User not found." };
      }
      targetUser = found;
    }

    threadId = `support-${targetUser.id}`;
    const newThread: DbThreadRow = {
      id: threadId,
      user_id: targetUser.id,
      user_name: targetUser.displayName,
      user_username: targetUser.username,
      user_email: targetUser.email,
      subject: input.subject?.trim() || "Account & Platform Support",
      status: "open",
      unread_by_admin: !actorIsAdmin,
      unread_by_user: actorIsAdmin,
      archived: false,
      muted: false,
      updated_at: nowIso,
    };
    await sbRest(cfg, "support_threads", {
      method: "POST",
      body: newThread,
      prefer: "resolution=merge-duplicates",
    });
  } else {
    if (!actorIsAdmin && existingThread.user_id !== actor.id) {
      return { threads: await getSupportThreadsForActorAsync(actor), error: "Unauthorized thread." };
    }
    const { data: existingMsgs } = await sbRest<DbMessageRow[]>(
      cfg,
      `support_messages?thread_id=eq.${encodeURIComponent(existingThread.id)}&select=sender_role&order=created_at.desc&limit=1`,
    );
    if (!actorIsAdmin && existingMsgs?.[0]?.sender_role === "user") {
      return {
        threads: await getSupportThreadsForActorAsync(actor),
        error: "Please wait for an Admin reply before sending another message.",
      };
    }
    await sbRest(cfg, `support_threads?id=eq.${encodeURIComponent(existingThread.id)}`, {
      method: "PATCH",
      body: {
        status: "open",
        unread_by_admin: !actorIsAdmin,
        unread_by_user: actorIsAdmin,
        updated_at: nowIso,
      },
    });
  }

  await sbRest(cfg, "support_messages", {
    method: "POST",
    body: {
      id: crypto.randomUUID(),
      thread_id: threadId,
      sender_id: actor.id,
      sender_name: actor.displayName,
      sender_role: actor.role,
      content,
      created_at: nowIso,
    },
  });

  const threads = await getSupportThreadsForActorAsync(actor);
  return { thread: threads.find((t) => t.id === threadId), threads };
}

export async function markSupportThreadReadAsync(actor: DemoUser, threadId: string): Promise<SupportThread[]> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return markSupportThreadRead(actor, threadId);

  await sbRest(
    cfg,
    `support_threads?id=eq.${encodeURIComponent(threadId)}${
      isAdminRole(actor.role) ? "" : `&user_id=eq.${encodeURIComponent(actor.id)}`
    }`,
    {
      method: "PATCH",
      body: isAdminRole(actor.role) ? { unread_by_admin: false } : { unread_by_user: false },
    },
  );
  return getSupportThreadsForActorAsync(actor);
}

export async function markSupportThreadUnreadAsync(actor: DemoUser, threadId: string): Promise<SupportThread[]> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return markSupportThreadUnread(actor, threadId);

  await sbRest(
    cfg,
    `support_threads?id=eq.${encodeURIComponent(threadId)}${
      isAdminRole(actor.role) ? "" : `&user_id=eq.${encodeURIComponent(actor.id)}`
    }`,
    {
      method: "PATCH",
      body: isAdminRole(actor.role) ? { unread_by_admin: true } : { unread_by_user: true },
    },
  );
  return getSupportThreadsForActorAsync(actor);
}

export async function toggleSupportThreadArchiveAsync(actor: DemoUser, threadId: string): Promise<SupportThread[]> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return toggleSupportThreadArchive(actor, threadId);

  const { data } = await sbRest<DbThreadRow[]>(
    cfg,
    `support_threads?id=eq.${encodeURIComponent(threadId)}&select=id,user_id,archived`,
  );
  const row = data?.[0];
  if (row && (isAdminRole(actor.role) || row.user_id === actor.id)) {
    await sbRest(cfg, `support_threads?id=eq.${encodeURIComponent(threadId)}`, {
      method: "PATCH",
      body: { archived: !row.archived },
    });
  }
  return getSupportThreadsForActorAsync(actor);
}

export async function toggleSupportThreadMuteAsync(actor: DemoUser, threadId: string): Promise<SupportThread[]> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return toggleSupportThreadMute(actor, threadId);

  const { data } = await sbRest<DbThreadRow[]>(
    cfg,
    `support_threads?id=eq.${encodeURIComponent(threadId)}&select=id,user_id,muted`,
  );
  const row = data?.[0];
  if (row && (isAdminRole(actor.role) || row.user_id === actor.id)) {
    await sbRest(cfg, `support_threads?id=eq.${encodeURIComponent(threadId)}`, {
      method: "PATCH",
      body: { muted: !row.muted },
    });
  }
  return getSupportThreadsForActorAsync(actor);
}

export async function setSupportThreadStatusAsync(
  actor: DemoUser,
  threadId: string,
  status: "open" | "resolved",
): Promise<SupportThread[]> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return setSupportThreadStatus(actor, threadId, status);
  if (!isAdminRole(actor.role)) return getSupportThreadsForActorAsync(actor);

  await sbRest(cfg, `support_threads?id=eq.${encodeURIComponent(threadId)}`, {
    method: "PATCH",
    body: { status },
  });
  return getSupportThreadsForActorAsync(actor);
}

export async function deleteSupportThreadAsync(actor: DemoUser, threadId: string): Promise<SupportThread[]> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return deleteSupportThread(actor, threadId);

  await sbRest(
    cfg,
    `support_threads?id=eq.${encodeURIComponent(threadId)}${
      isAdminRole(actor.role) ? "" : `&user_id=eq.${encodeURIComponent(actor.id)}`
    }`,
    { method: "DELETE" },
  );
  return getSupportThreadsForActorAsync(actor);
}
