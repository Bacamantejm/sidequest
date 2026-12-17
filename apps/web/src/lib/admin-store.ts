import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import type { UserRole } from "@/lib/demo-auth";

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
