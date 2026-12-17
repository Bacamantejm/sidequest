import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { isAdminRole, type DemoUser } from "@/lib/demo-auth";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listAllDemoAccounts } from "@/lib/demo-store";
import { getAuditLogs } from "@/lib/admin-store";

export type NotificationKind =
  | "registration_approval"
  | "skill_swap"
  | "teach_offer"
  | "connect_request"
  | "quest_application"
  | "system";

export type ConnectStatus = "pending" | "accepted" | "declined";

export interface DemoNotification {
  id: string;
  userId: string;
  kind: NotificationKind;
  actorName: string;
  actorUsername: string;
  title: string;
  body: string;
  questId?: string;
  questTitle?: string;
  offerSummary?: string;
  targetUserId?: string;
  read: boolean;
  connectStatus?: ConnectStatus;
  createdAt: string;
}

export interface DemoChatThread {
  id: string;
  userId: string;
  peerName: string;
  peerUsername: string;
  questId: string;
  questTitle: string;
  lastMessage: string;
  unread: boolean;
  updatedAt: string;
}

interface NotificationsStore {
  notifications: DemoNotification[];
  threads: DemoChatThread[];
}

const PRIMARY_PATH = path.join(process.cwd(), ".demo-notifications.json");
const FALLBACK_PATH = path.join(os.tmpdir(), "sidequest-demo-notifications.json");

function getReadablePath(): string | null {
  if (fs.existsSync(PRIMARY_PATH)) return PRIMARY_PATH;
  if (fs.existsSync(FALLBACK_PATH)) return FALLBACK_PATH;
  return null;
}

function readStore(): NotificationsStore {
  const filePath = getReadablePath();
  if (!filePath) return { notifications: [], threads: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as Partial<NotificationsStore>;
    return {
      notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
      threads: Array.isArray(raw.threads) ? raw.threads : [],
    };
  } catch {
    return { notifications: [], threads: [] };
  }
}

function writeStore(store: NotificationsStore): void {
  const json = JSON.stringify(store, null, 2);
  try {
    fs.writeFileSync(PRIMARY_PATH, json, "utf8");
  } catch {
    fs.writeFileSync(FALLBACK_PATH, json, "utf8");
  }
}

function ensureUserSeed(userId: string): NotificationsStore {
  const store = readStore();
  if (isSupabaseConfigured()) {
    return store;
  }
  const hasNotifs = store.notifications.some((n) => n.userId === userId);
  const hasThreads = store.threads.some((t) => t.userId === userId);

  if (hasNotifs && hasThreads) return store;

  const now = Date.now();
  if (!hasNotifs) {
    store.notifications.unshift(
      {
        id: `notif-${userId}-1`,
        userId,
        kind: "skill_swap",
        actorName: "Mikaela Tan",
        actorUsername: "mika_draws",
        title: "Wants to Skill Swap with you",
        body: "I can polish your Canva presentation slides in exchange for a 2-star MLBB duo carry!",
        questId: "demo-quest-1",
        questTitle: "MLBB Mythic Duo — Need Tank/Support for 2 Stars",
        offerSummary: "Canva Deck Polish ↔ MLBB Duo",
        read: false,
        connectStatus: "pending",
        createdAt: new Date(now - 8 * 60 * 1000).toISOString(),
      },
      {
        id: `notif-${userId}-2`,
        userId,
        kind: "teach_offer",
        actorName: "Kai Santos",
        actorUsername: "kai_roamer",
        title: "Offered to teach & pair-debug",
        body: "Saw your tech quest—happy to hop on a 15-min Safe Talk session and walk you through Tailwind grid + React hooks.",
        questId: "demo-quest-3",
        questTitle: "Quick 15-Min Feedback on My Portfolio Hero Layout",
        offerSummary: "15-Min Live Tutoring",
        read: false,
        connectStatus: "pending",
        createdAt: new Date(now - 42 * 60 * 1000).toISOString(),
      },
      {
        id: `notif-${userId}-3`,
        userId,
        kind: "quest_application",
        actorName: "Jules Reyes",
        actorUsername: "jules_fixit",
        title: "Applied to your Team-Up Quest",
        body: "Free right after 3 PM! I can help carry boxes up to Bldg B.",
        questId: "demo-quest-2",
        questTitle: "Team-Up: Help Move 4 Dorm Boxes + Organize Study Desk",
        read: true,
        createdAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
      },
    );
  }

  if (!hasThreads) {
    store.threads.unshift(
      {
        id: `thread-${userId}-1`,
        userId,
        peerName: "Mikaela Tan",
        peerUsername: "mika_draws",
        questId: "demo-quest-1",
        questTitle: "MLBB Mythic Duo — Need Tank/Support",
        lastMessage: "Hey! Ready whenever you are for the skill swap.",
        unread: true,
        updatedAt: new Date(now - 10 * 60 * 1000).toISOString(),
      },
      {
        id: `thread-${userId}-2`,
        userId,
        peerName: "Kai Santos",
        peerUsername: "kai_roamer",
        questId: "demo-quest-3",
        questTitle: "Quick 15-Min Portfolio Feedback",
        lastMessage: "Sent 3 quick layout tips in Safe Talk Box!",
        unread: false,
        updatedAt: new Date(now - 90 * 60 * 1000).toISOString(),
      },
    );
  }

  writeStore(store);
  return store;
}

export function getNotificationsSnapshot(userId: string): {
  notifications: DemoNotification[];
  threads: DemoChatThread[];
} {
  const store = ensureUserSeed(userId);
  return {
    notifications: store.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    threads: store.threads
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
  };
}

export function getNotificationsForActor(actor: DemoUser): {
  notifications: DemoNotification[];
  threads: DemoChatThread[];
} {
  if (!isAdminRole(actor.role)) {
    return getNotificationsSnapshot(actor.id);
  }

  const pendingUsers = listAllDemoAccounts().filter((u) => u.approvalStatus === "pending");
  const pendingNotifs: DemoNotification[] = pendingUsers.map((u) => ({
    id: `approval-${u.id}`,
    userId: actor.id,
    kind: "registration_approval",
    actorName: u.displayName,
    actorUsername: u.username,
    title: "New account awaiting approval",
    body: `${u.email}${u.campusName ? ` • ${u.campusName}` : ""}${
      u.bio ? ` — "${u.bio}"` : ""
    }`,
    offerSummary: "Verify Account Safety",
    targetUserId: u.id,
    read: false,
    connectStatus: "pending",
    createdAt: u.createdAt,
  }));

  const recentAdminEvents: DemoNotification[] = getAuditLogs(8)
    .filter((log) => log.action !== "USER_REGISTERED_PENDING")
    .map((log) => ({
      id: `audit-${log.id}`,
      userId: actor.id,
      kind: "system",
      actorName: log.actorEmail,
      actorUsername: log.actorRole,
      title: log.action.replaceAll("_", " "),
      body: log.details,
      read: true,
      createdAt: log.timestamp,
    }));

  return {
    notifications: [...pendingNotifs, ...recentAdminEvents],
    threads: [],
  };
}

export function markNotificationRead(userId: string, notificationId: string) {
  const store = ensureUserSeed(userId);
  store.notifications = store.notifications.map((n) =>
    n.userId === userId && n.id === notificationId ? { ...n, read: true } : n,
  );
  writeStore(store);
  return getNotificationsSnapshot(userId);
}

export function markAllNotificationsRead(userId: string) {
  const store = ensureUserSeed(userId);
  store.notifications = store.notifications.map((n) =>
    n.userId === userId ? { ...n, read: true } : n,
  );
  writeStore(store);
  return getNotificationsSnapshot(userId);
}

export function respondToConnectNotification(
  userId: string,
  notificationId: string,
  decision: "accepted" | "declined",
) {
  const store = ensureUserSeed(userId);
  let target: DemoNotification | undefined;

  store.notifications = store.notifications.map((n) => {
    if (n.userId === userId && n.id === notificationId) {
      target = { ...n, read: true, connectStatus: decision };
      return target;
    }
    return n;
  });

  if (target && decision === "accepted") {
    const t = target;
    const existing = store.threads.find(
      (th) => th.userId === userId && th.peerUsername === t.actorUsername,
    );
    const nowIso = new Date().toISOString();
    if (existing) {
      existing.lastMessage = `Connected! "${t.offerSummary ?? t.title}" accepted.`;
      existing.unread = false;
      existing.updatedAt = nowIso;
    } else {
      store.threads.unshift({
        id: crypto.randomUUID(),
        userId,
        peerName: t.actorName,
        peerUsername: t.actorUsername,
        questId: t.questId ?? "demo-quest-1",
        questTitle: t.questTitle ?? "Skill Swap & Connect",
        lastMessage: `Connected! "${t.offerSummary ?? t.title}" accepted.`,
        unread: false,
        updatedAt: nowIso,
      });
    }
  }

  writeStore(store);
  return getNotificationsSnapshot(userId);
}

export function addQuestLaunchNotification(
  userId: string,
  questId: string,
  questTitle: string,
) {
  const store = ensureUserSeed(userId);
  store.notifications.unshift({
    id: crypto.randomUUID(),
    userId,
    kind: "system",
    actorName: "SideQuest Board",
    actorUsername: "sidequest",
    title: "Your SideQuest is live!",
    body: `"${questTitle}" is now visible to helpers for Skill Swaps, tutoring, and applications.`,
    questId,
    questTitle,
    read: false,
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
}
