import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import type { UserRole } from "@/lib/demo-auth";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export interface SystemSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  registrationEnabled: boolean;
  requireApproval: boolean;
  updatedAt: string;
  updatedBy: string;
}

export type AuditAction =
  | "USER_APPROVED"
  | "USER_REJECTED"
  | "USER_UPDATED"
  | "ROLE_CHANGED"
  | "USER_SUSPENDED"
  | "USER_UNSUSPENDED"
  | "USER_REMOVED"
  | "PASSWORD_FORCE_RESET"
  | "SETTINGS_UPDATED"
  | "USER_REGISTERED_PENDING";

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorEmail: string;
  actorRole: UserRole;
  action: AuditAction;
  targetUserId?: string;
  targetEmail?: string;
  details: string;
}

interface AdminStoreData {
  settings: SystemSettings;
  auditLogs: AuditLogEntry[];
}

const PRIMARY_PATH = path.join(process.cwd(), ".demo-admin.json");
const FALLBACK_PATH = path.join(os.tmpdir(), "sidequest-demo-admin.json");

const DEFAULT_SETTINGS: SystemSettings = {
  maintenanceMode: false,
  maintenanceMessage:
    "SideQuest is undergoing scheduled maintenance. Only administrators can access the platform right now.",
  registrationEnabled: true,
  requireApproval: true,
  updatedAt: "2026-12-16T08:00:00.000Z",
  updatedBy: "admin@sidequest.local",
};

function getReadablePath(): string | null {
  if (fs.existsSync(PRIMARY_PATH)) return PRIMARY_PATH;
  if (fs.existsSync(FALLBACK_PATH)) return FALLBACK_PATH;
  return null;
}

function readAdminStore(): AdminStoreData {
  const filePath = getReadablePath();
  if (!filePath) {
    return { settings: { ...DEFAULT_SETTINGS }, auditLogs: [] };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as Partial<AdminStoreData>;
    return {
      settings: {
        ...DEFAULT_SETTINGS,
        ...(raw.settings ?? {}),
      },
      auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
    };
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, auditLogs: [] };
  }
}

function writeAdminStore(data: AdminStoreData): void {
  const json = JSON.stringify(data, null, 2);
  try {
    fs.writeFileSync(PRIMARY_PATH, json, "utf8");
  } catch {
    fs.writeFileSync(FALLBACK_PATH, json, "utf8");
  }
}

export function getSystemSettings(): SystemSettings {
  return readAdminStore().settings;
}

export function updateSystemSettings(
  actor: { id: string; email: string; role: UserRole },
  patch: Partial<
    Pick<
      SystemSettings,
      "maintenanceMode" | "maintenanceMessage" | "registrationEnabled" | "requireApproval"
    >
  >,
): SystemSettings {
  const data = readAdminStore();
  const next: SystemSettings = {
    ...data.settings,
    ...patch,
    maintenanceMessage:
      typeof patch.maintenanceMessage === "string" && patch.maintenanceMessage.trim().length > 0
        ? patch.maintenanceMessage.trim()
        : data.settings.maintenanceMessage,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.email,
  };
  data.settings = next;
  data.auditLogs.unshift({
    id: crypto.randomUUID(),
    timestamp: next.updatedAt,
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "SETTINGS_UPDATED",
    details: `Maintenance=${next.maintenanceMode ? "ON" : "OFF"}, Registration=${
      next.registrationEnabled ? "ON" : "OFF"
    }, Approval=${next.requireApproval ? "REQUIRED" : "AUTO"}`,
  });
  data.auditLogs = data.auditLogs.slice(0, 200);
  writeAdminStore(data);
  return next;
}

export function getAuditLogs(limit = 100): AuditLogEntry[] {
  return readAdminStore().auditLogs.slice(0, limit);
}

export function recordAuditLog(entry: Omit<AuditLogEntry, "id" | "timestamp">): AuditLogEntry {
  const data = readAdminStore();
  const full: AuditLogEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  data.auditLogs.unshift(full);
  data.auditLogs = data.auditLogs.slice(0, 200);
  writeAdminStore(data);
  return full;
}

function getSupabaseRestConfig(): { url: string; serviceKey: string } | null {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey || url.includes("your-project-ref")) return null;
  return { url, serviceKey };
}

export async function getSystemSettingsAsync(): Promise<SystemSettings> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) return getSystemSettings();

  try {
    const res = await fetch(`${cfg.url}/rest/v1/system_settings?id=eq.1&select=*`, {
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
      },
      cache: "no-store",
    });
    if (!res.ok) return getSystemSettings();
    const rows = (await res.json()) as {
      maintenance_mode?: boolean;
      maintenance_message?: string;
      registration_enabled?: boolean;
      require_admin_approval?: boolean;
      updated_at?: string;
    }[];
    const row = rows[0];
    if (!row) return { ...DEFAULT_SETTINGS };
    return {
      maintenanceMode: Boolean(row.maintenance_mode),
      maintenanceMessage: row.maintenance_message || DEFAULT_SETTINGS.maintenanceMessage,
      registrationEnabled: row.registration_enabled ?? true,
      requireApproval: row.require_admin_approval ?? true,
      updatedAt: row.updated_at || DEFAULT_SETTINGS.updatedAt,
      updatedBy: "Super Admin",
    };
  } catch {
    return getSystemSettings();
  }
}

export async function updateSystemSettingsAsync(
  actor: { id: string; email: string; role: UserRole },
  patch: Partial<
    Pick<
      SystemSettings,
      "maintenanceMode" | "maintenanceMessage" | "registrationEnabled" | "requireApproval"
    >
  >,
): Promise<SystemSettings> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) return updateSystemSettings(actor, patch);

  const current = await getSystemSettingsAsync();
  const next: SystemSettings = {
    ...current,
    ...patch,
    maintenanceMessage:
      typeof patch.maintenanceMessage === "string" && patch.maintenanceMessage.trim().length > 0
        ? patch.maintenanceMessage.trim()
        : current.maintenanceMessage,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.email,
  };

  await fetch(`${cfg.url}/rest/v1/system_settings?id=eq.1`, {
    method: "PATCH",
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      maintenance_mode: next.maintenanceMode,
      maintenance_message: next.maintenanceMessage,
      registration_enabled: next.registrationEnabled,
      require_admin_approval: next.requireApproval,
      updated_at: next.updatedAt,
      updated_by: actor.id,
    }),
  });

  await recordAuditLogAsync({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "SETTINGS_UPDATED",
    details: `Maintenance=${next.maintenanceMode ? "ON" : "OFF"}, Registration=${
      next.registrationEnabled ? "ON" : "OFF"
    }, Approval=${next.requireApproval ? "REQUIRED" : "AUTO"}`,
  });

  return next;
}

export async function getAuditLogsAsync(limit = 100): Promise<AuditLogEntry[]> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) return getAuditLogs(limit);

  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/audit_logs?select=*&order=created_at.desc&limit=${limit}`,
      {
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
        },
        cache: "no-store",
      },
    );
    if (!res.ok) return getAuditLogs(limit);
    const rows = (await res.json()) as {
      id: string;
      created_at: string;
      actor_id?: string | null;
      actor_email: string;
      actor_role: UserRole;
      action: AuditAction;
      target_user_id?: string | null;
      target_email?: string | null;
      details: string;
    }[];
    return rows.map((r) => ({
      id: r.id,
      timestamp: r.created_at,
      actorId: r.actor_id || "",
      actorEmail: r.actor_email,
      actorRole: r.actor_role,
      action: r.action,
      targetUserId: r.target_user_id ?? undefined,
      targetEmail: r.target_email ?? undefined,
      details: r.details,
    }));
  } catch {
    return getAuditLogs(limit);
  }
}

export async function recordAuditLogAsync(
  entry: Omit<AuditLogEntry, "id" | "timestamp">,
): Promise<AuditLogEntry> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) return recordAuditLog(entry);

  const full: AuditLogEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...entry,
  };

  await fetch(`${cfg.url}/rest/v1/audit_logs`, {
    method: "POST",
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      id: full.id,
      actor_id: full.actorId || null,
      actor_email: full.actorEmail,
      actor_role: full.actorRole,
      action: full.action,
      target_user_id: full.targetUserId || null,
      target_email: full.targetEmail || null,
      details: full.details,
      created_at: full.timestamp,
    }),
  }).catch(() => {});

  return full;
}
