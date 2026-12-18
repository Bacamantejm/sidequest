import { normalizeRole, type ApprovalStatus, type DemoUser } from "@/lib/demo-auth";
import type { AdminUserRecord } from "@/lib/demo-store";
import { recordAuditLogAsync } from "@/lib/admin-store";

interface SupabaseAdminUserRaw {
  id: string;
  email?: string;
  created_at?: string;
  banned_until?: string | null;
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
}

function getSupabaseAdminConfig(): { url: string; serviceKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey || url.includes("your-project-ref")) return null;
  return { url: url.replace(/\/$/, ""), serviceKey };
}

function mapRawUser(raw: SupabaseAdminUserRaw): AdminUserRecord {
  const meta = raw.user_metadata ?? {};
  const appMeta = raw.app_metadata ?? {};
  const email = raw.email || `${raw.id}@sidequest.local`;
  const username =
    (typeof meta.username === "string" && meta.username) ||
    email.split("@")[0] ||
    "user";
  const displayName =
    (typeof meta.display_name === "string" && meta.display_name) ||
    (typeof meta.full_name === "string" && meta.full_name) ||
    username;
  const role = normalizeRole(
    (typeof appMeta.role === "string" ? appMeta.role : undefined) ??
      (typeof meta.role === "string" ? meta.role : undefined),
  );
  const approvalRaw = appMeta.approval_status ?? meta.approval_status;
  const approvalStatus: ApprovalStatus =
    approvalRaw === "pending" || approvalRaw === "rejected" ? approvalRaw : "approved";
  const bannedUntil = raw.banned_until ? new Date(raw.banned_until).getTime() : 0;
  const isSuspended = Number.isFinite(bannedUntil) && bannedUntil > Date.now();

  return {
    id: raw.id,
    email,
    username,
    displayName,
    campusName: typeof meta.campus_name === "string" ? meta.campus_name : null,
    address: typeof meta.address === "string" ? meta.address : null,
    phone: typeof meta.phone === "string" ? meta.phone : null,
    bio: typeof meta.bio === "string" ? meta.bio : "",
    creditsBalance: typeof meta.credits_balance === "number" ? meta.credits_balance : 100,
    xp: typeof meta.xp === "number" ? meta.xp : 0,
    level: typeof meta.level === "number" ? meta.level : 1,
    questsCompletedCount:
      typeof meta.quests_completed_count === "number" ? meta.quests_completed_count : 0,
    role,
    approvalStatus,
    isSuspended,
    suspendReason: typeof appMeta.suspend_reason === "string" ? appMeta.suspend_reason : null,
    provider: typeof appMeta.provider === "string" ? appMeta.provider : "email",
    createdAt: raw.created_at || new Date().toISOString(),
  };
}

export async function listSupabaseAdminUsers(): Promise<AdminUserRecord[]> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return [];

  const res = await fetch(`${cfg.url}/auth/v1/admin/users?per_page=200`, {
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
    },
    cache: "no-store",
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { users?: SupabaseAdminUserRaw[] };
  return (data.users ?? []).map(mapRawUser);
}

async function getSupabaseAdminUserById(
  cfg: { url: string; serviceKey: string },
  userId: string,
): Promise<SupabaseAdminUserRaw | null> {
  const res = await fetch(`${cfg.url}/auth/v1/admin/users/${userId}`, {
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
    },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as SupabaseAdminUserRaw;
}

async function updateSupabaseAdminUser(
  cfg: { url: string; serviceKey: string },
  userId: string,
  payload: Record<string, unknown>,
): Promise<{ error?: string }> {
  const res = await fetch(`${cfg.url}/auth/v1/admin/users/${userId}`, {
    method: "PUT",
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { msg?: string; message?: string } | null;
    return { error: err?.msg || err?.message || "Failed to update Supabase user." };
  }
  return {};
}

export async function runSupabaseAdminUserAction(
  actor: DemoUser,
  input: {
    action: string;
    targetUserId: string;
    role?: string;
    reason?: string;
    newPassword?: string;
    displayName?: string;
    username?: string;
    email?: string;
    campusName?: string;
    bio?: string;
  },
): Promise<{ error?: string }> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) {
    return {
      error:
        "SUPABASE_SERVICE_ROLE_KEY is missing in server environment variables. Add it in Vercel Project Settings.",
    };
  }

  const targetRaw = await getSupabaseAdminUserById(cfg, input.targetUserId);
  if (!targetRaw) return { error: "User not found in Supabase Auth." };
  const target = mapRawUser(targetRaw);

  if (input.action === "approve_user") {
    const res = await updateSupabaseAdminUser(cfg, target.id, {
      app_metadata: { ...(targetRaw.app_metadata ?? {}), approval_status: "approved" },
    });
    if (res.error) return res;
    await recordAuditLogAsync({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "USER_APPROVED",
      targetUserId: target.id,
      targetEmail: target.email,
      details: `Approved registration for ${target.displayName} (@${target.username})`,
    });
    return {};
  }

  if (input.action === "reject_user") {
    const res = await updateSupabaseAdminUser(cfg, target.id, {
      app_metadata: { ...(targetRaw.app_metadata ?? {}), approval_status: "rejected" },
    });
    if (res.error) return res;
    await recordAuditLogAsync({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "USER_REJECTED",
      targetUserId: target.id,
      targetEmail: target.email,
      details: `Rejected registration for ${target.displayName} (@${target.username})`,
    });
    return {};
  }

  if (input.action === "update_role") {
    if (actor.role !== "super_admin") {
      return { error: "Only Super Admin can change user roles." };
    }
    if (target.id === actor.id) {
      return { error: "You cannot demote your own active Super Admin account." };
    }
    const nextRole = normalizeRole(input.role);
    const res = await updateSupabaseAdminUser(cfg, target.id, {
      app_metadata: { ...(targetRaw.app_metadata ?? {}), role: nextRole },
    });
    if (res.error) return res;
    await recordAuditLogAsync({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "ROLE_CHANGED",
      targetUserId: target.id,
      targetEmail: target.email,
      details: `Changed role of @${target.username} from ${target.role} to ${nextRole}`,
    });
    return {};
  }

  if (input.action === "edit_user") {
    const nextMeta = {
      ...(targetRaw.user_metadata ?? {}),
      ...(input.displayName ? { display_name: input.displayName.trim() } : {}),
      ...(input.username ? { username: input.username.trim().toLowerCase() } : {}),
      ...(input.campusName !== undefined ? { campus_name: input.campusName.trim() || null } : {}),
      ...(input.bio !== undefined ? { bio: input.bio.trim() } : {}),
    };
    const res = await updateSupabaseAdminUser(cfg, target.id, {
      ...(input.email ? { email: input.email.trim().toLowerCase() } : {}),
      user_metadata: nextMeta,
    });
    if (res.error) return res;
    await recordAuditLogAsync({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "USER_UPDATED",
      targetUserId: target.id,
      targetEmail: target.email,
      details: `Updated profile details for @${target.username}`,
    });
    return {};
  }

  if (input.action === "toggle_suspend") {
    if (target.id === actor.id || target.role === "super_admin") {
      return { error: "You cannot suspend this protected account." };
    }
    const nextSuspended = !target.isSuspended;
    const cleanReason = (input.reason ?? "").trim();
    if (nextSuspended && cleanReason.length < 3) {
      return { error: "Please provide a reason for suspending this account." };
    }
    const res = await updateSupabaseAdminUser(cfg, target.id, {
      ban_duration: nextSuspended ? "876000h" : "none",
      app_metadata: {
        ...(targetRaw.app_metadata ?? {}),
        suspend_reason: nextSuspended ? cleanReason : null,
      },
    });
    if (res.error) return res;
    await recordAuditLogAsync({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: nextSuspended ? "USER_SUSPENDED" : "USER_UNSUSPENDED",
      targetUserId: target.id,
      targetEmail: target.email,
      details: nextSuspended
        ? `Suspended @${target.username}. Reason: ${cleanReason}`
        : `Restored @${target.username}`,
    });
    return {};
  }

  if (input.action === "force_reset_password") {
    if (actor.role !== "super_admin") {
      return { error: "Only Super Admin can force-reset user passwords." };
    }
    if (!input.newPassword || input.newPassword.length < 8) {
      return { error: "New password must be at least 8 characters." };
    }
    const res = await updateSupabaseAdminUser(cfg, target.id, {
      password: input.newPassword,
    });
    if (res.error) return res;
    await recordAuditLogAsync({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "PASSWORD_FORCE_RESET",
      targetUserId: target.id,
      targetEmail: target.email,
      details: `Force-reset password for @${target.username}`,
    });
    return {};
  }

  if (input.action === "remove_user") {
    if (target.id === actor.id || target.role === "super_admin") {
      return { error: "You cannot remove this protected account." };
    }
    const cleanReason = (input.reason ?? "").trim();
    if (cleanReason.length < 3) {
      return { error: "Please provide a reason for removing this account." };
    }
    const res = await fetch(`${cfg.url}/auth/v1/admin/users/${target.id}`, {
      method: "DELETE",
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
      },
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => null)) as { msg?: string } | null;
      return { error: err?.msg || "Failed to delete Supabase user." };
    }
    await recordAuditLogAsync({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "USER_REMOVED",
      targetUserId: target.id,
      targetEmail: target.email,
      details: `Removed account ${target.displayName} (@${target.username}). Reason: ${cleanReason}`,
    });
    return {};
  }

  return { error: "Unknown action." };
}
