import crypto from "node:crypto";
import { isAdminRole, type DemoUser } from "@/lib/demo-auth";
import {
  getNotificationsForActor,
  markAllNotificationsRead,
  markNotificationRead,
  type DemoChatThread,
  type DemoNotification,
} from "@/lib/demo-notifications";
import { listSupabaseAdminUsers } from "@/lib/supabase/admin-users";
import { getSupabaseServiceConfig, sbRest } from "@/lib/supabase/service-rest";

export type NotificationKind =
  | "quest_apply"
  | "safe_talk"
  | "help_me_now"
  | "signup_pending"
  | "safety_report"
  | "payout"
  | "system";

interface DbNotificationRow {
  id: string;
  user_id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string;
  actor_name: string | null;
  read: boolean;
  created_at: string;
}

function mapRow(r: DbNotificationRow): DemoNotification {
  return {
    id: r.id,
    userId: r.user_id,
    kind:
      r.kind === "quest_apply"
        ? "quest_application"
        : r.kind === "signup_pending"
          ? "registration_approval"
          : "system",
    actorName: r.actor_name || "SideQuest",
    actorUsername: "sidequest",
    title: r.title,
    body: r.body,
    questId: r.href.startsWith("/quests/") ? r.href.replace("/quests/", "") : undefined,
    createdAt: r.created_at,
    read: r.read,
  };
}

export async function listNotificationsForActorAsync(actor: DemoUser): Promise<{
  notifications: DemoNotification[];
  threads: DemoChatThread[];
}> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) {
    return getNotificationsForActor(actor);
  }

  const adminFilter = isAdminRole(actor.role)
    ? `or=(user_id.eq.${encodeURIComponent(actor.id)},kind.in.(signup_pending,safety_report,help_me_now,payout))`
    : `user_id=eq.${encodeURIComponent(actor.id)}`;

  const { data } = await sbRest<DbNotificationRow[]>(
    cfg,
    `notifications?${adminFilter}&select=*&order=created_at.desc&limit=40`,
  );

  const notifications = (data ?? []).map(mapRow);

  // Include pending Supabase Auth signups for admins
  if (isAdminRole(actor.role)) {
    const users = await listSupabaseAdminUsers();
    const pending = users.filter((u) => u.approvalStatus === "pending");
    for (const u of pending) {
      notifications.unshift({
        id: `pending-signup-${u.id}`,
        userId: actor.id,
        kind: "registration_approval",
        actorName: u.displayName,
        actorUsername: u.username,
        title: `New signup pending approval • ${u.displayName}`,
        body: `@${u.username} (${u.email}) is waiting for account confirmation.`,
        createdAt: u.createdAt,
        read: false,
        targetUserId: u.id,
      });
    }
  }

  return { notifications, threads: [] };
}

export async function createNotificationAsync(input: {
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href?: string;
  actorName?: string;
}): Promise<void> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) return;

  await sbRest(cfg, "notifications", {
    method: "POST",
    body: {
      id: crypto.randomUUID(),
      user_id: input.userId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      href: input.href || "/",
      actor_name: input.actorName || "SideQuest",
      read: false,
    },
  });
}

export async function markNotificationReadAsync(
  actor: DemoUser,
  notificationId: string,
): Promise<void> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) {
    markNotificationRead(actor.id, notificationId);
    return;
  }
  await sbRest(cfg, `notifications?id=eq.${encodeURIComponent(notificationId)}`, {
    method: "PATCH",
    body: { read: true },
  });
}

export async function markAllNotificationsReadAsync(actor: DemoUser): Promise<void> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) {
    markAllNotificationsRead(actor.id);
    return;
  }
  await sbRest(cfg, `notifications?user_id=eq.${encodeURIComponent(actor.id)}&read=eq.false`, {
    method: "PATCH",
    body: { read: true },
  });
}
