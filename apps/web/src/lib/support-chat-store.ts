import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { isAdminRole, type DemoUser, type UserRole } from "@/lib/demo-auth";
import { isSupabaseConfigured } from "@/lib/supabase/client";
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
