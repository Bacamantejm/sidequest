import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {
  isAdminRole,
  normalizeRole,
  type ApprovalStatus,
  type DemoUser,
  type UserRole,
} from "@/lib/demo-auth";
import { getSystemSettings, recordAuditLog } from "@/lib/admin-store";

interface StoredDemoAccount extends DemoUser {
  passwordHash: string;
  createdAt: string;
}

export interface AdminUserRecord extends DemoUser {
  createdAt: string;
}

const PRIMARY_DB_PATH = path.join(process.cwd(), ".demo-users.json");
const FALLBACK_DB_PATH = path.join(os.tmpdir(), "sidequest-demo-users.json");

function getReadablePath(): string | null {
  if (fs.existsSync(PRIMARY_DB_PATH)) return PRIMARY_DB_PATH;
  if (fs.existsSync(FALLBACK_DB_PATH)) return FALLBACK_DB_PATH;
  return null;
}

function hashPassword(password: string, salt = crypto.randomBytes(16).toString("hex")): string {
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(key, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function toPublicUser(acc: StoredDemoAccount): DemoUser {
  return {
    id: acc.id,
    email: acc.email,
    username: acc.username,
    displayName: acc.displayName,
    campusName: acc.campusName,
    address: acc.address ?? null,
    phone: acc.phone ?? null,
    bio: acc.bio,
    creditsBalance: acc.creditsBalance,
    xp: acc.xp,
    level: acc.level,
    questsCompletedCount: acc.questsCompletedCount,
    role: normalizeRole(acc.role),
    approvalStatus: acc.approvalStatus ?? "approved",
    isSuspended: Boolean(acc.isSuspended),
    suspendReason: acc.suspendReason ?? null,
    provider: acc.provider,
  };
}

function toAdminRecord(acc: StoredDemoAccount): AdminUserRecord {
  return {
    ...toPublicUser(acc),
    createdAt: acc.createdAt,
  };
}

const SEEDED_ACCOUNTS: Array<{
  id: string;
  email: string;
  username: string;
  displayName: string;
  campusName: string | null;
  address: string | null;
  phone: string | null;
  bio: string;
  creditsBalance: number;
  xp: number;
  level: number;
  questsCompletedCount: number;
  role: UserRole;
  password: string;
}> = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    email: "superadmin@sidequest.local",
    username: "super_admin",
    displayName: "Super Admin",
    campusName: "SideQuest HQ",
    address: "Admin Console",
    phone: "09170000001",
    bio: "Platform Super Admin & Trust/Safety Lead.",
    creditsBalance: 999,
    xp: 2500,
    level: 10,
    questsCompletedCount: 42,
    role: "super_admin",
    password: "SideQuest123!",
  },
  {
    id: "00000000-0000-0000-0000-000000000002",
    email: "admin@sidequest.local",
    username: "admin_ops",
    displayName: "Platform Admin",
    campusName: "SideQuest HQ",
    address: "Operations Desk",
    phone: "09170000002",
    bio: "Platform Admin for approvals and moderation.",
    creditsBalance: 500,
    xp: 1200,
    level: 6,
    questsCompletedCount: 20,
    role: "admin",
    password: "SideQuest123!",
  },
  {
    id: "11111111-1111-1111-1111-111111111111",
    email: "kai@campus.edu",
    username: "kai_roamer",
    displayName: "Kai Santos",
    campusName: "UP Diliman",
    address: "Bldg B / Main Library",
    phone: "09171111111",
    bio: "Mythic roam main & React/Tailwind bug fixer.",
    creditsBalance: 145,
    xp: 340,
    level: 3,
    questsCompletedCount: 11,
    role: "user",
    password: "SideQuest123!",
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    email: "mikaela@campus.edu",
    username: "mika_draws",
    displayName: "Mikaela Tan",
    campusName: "Ateneo de Manila",
    address: "Gonzaga Hall",
    phone: "09172222222",
    bio: "Chibi artist, Canva deck wizard, and friendly math tutor.",
    creditsBalance: 210,
    xp: 480,
    level: 4,
    questsCompletedCount: 16,
    role: "user",
    password: "SideQuest123!",
  },
  {
    id: "33333333-3333-3333-3333-333333333333",
    email: "jules@campus.edu",
    username: "jules_fixit",
    displayName: "Jules Reyes",
    campusName: "Open Community",
    address: "Dasma / Dorm Zone",
    phone: "09173333333",
    bio: "Always down for 15-min favors & carrying heavy dorm boxes.",
    creditsBalance: 120,
    xp: 220,
    level: 2,
    questsCompletedCount: 7,
    role: "admin",
    password: "SideQuest123!",
  },
];

function ensureSeeded(accounts: StoredDemoAccount[]): StoredDemoAccount[] {
  const isInitialBootstrap = accounts.length === 0;
  let changed = false;
  for (const seed of SEEDED_ACCOUNTS) {
    const isCoreAdmin =
      seed.id === "00000000-0000-0000-0000-000000000001" ||
      seed.id === "00000000-0000-0000-0000-000000000002";
    const existing = accounts.find(
      (a) => a.id === seed.id || a.email.toLowerCase() === seed.email,
    );
    if (!existing) {
      // Only seed non-admin sample accounts on initial bootstrap so removed users stay removed
      if (!isInitialBootstrap && !isCoreAdmin) {
        continue;
      }
      accounts.push({
        id: seed.id,
        email: seed.email,
        username: seed.username,
        displayName: seed.displayName,
        campusName: seed.campusName,
        address: seed.address,
        phone: seed.phone,
        bio: seed.bio,
        creditsBalance: seed.creditsBalance,
        xp: seed.xp,
        level: seed.level,
        questsCompletedCount: seed.questsCompletedCount,
        role: seed.role,
        approvalStatus: "approved",
        isSuspended: false,
        provider: "email",
        passwordHash: hashPassword(seed.password),
        createdAt: "2026-12-01T08:00:00.000Z",
      });
      changed = true;
    } else {
      if (
        seed.id === "00000000-0000-0000-0000-000000000001" &&
        existing.email.toLowerCase() !== seed.email
      ) {
        existing.email = seed.email;
        existing.role = "super_admin";
        existing.passwordHash = hashPassword(seed.password);
        changed = true;
      }
      if (
        seed.id === "00000000-0000-0000-0000-000000000002" &&
        existing.role !== "admin"
      ) {
        existing.role = "admin";
        changed = true;
      }
      if (!existing.approvalStatus) {
        existing.approvalStatus = "approved";
        changed = true;
      }
    }
  }
  if (changed) writeAccounts(accounts);
  return accounts;
}

function readAccounts(): StoredDemoAccount[] {
  const dbPath = getReadablePath();
  if (!dbPath) {
    return ensureSeeded([]);
  }
  try {
    const raw = fs.readFileSync(dbPath, "utf8");
    const parsed = JSON.parse(raw);
    return ensureSeeded(Array.isArray(parsed) ? (parsed as StoredDemoAccount[]) : []);
  } catch {
    return ensureSeeded([]);
  }
}

function writeAccounts(accounts: StoredDemoAccount[]): void {
  const json = JSON.stringify(accounts, null, 2);
  try {
    fs.writeFileSync(PRIMARY_DB_PATH, json, "utf8");
  } catch {
    fs.writeFileSync(FALLBACK_DB_PATH, json, "utf8");
  }
}

export function registerDemoAccount(input: {
  email: string;
  password: string;
  displayName: string;
  username: string;
  campusName?: string;
  bio?: string;
}): { user?: DemoUser; pendingApproval?: boolean; error?: string } {
  const settings = getSystemSettings();
  if (!settings.registrationEnabled) {
    return { error: "New registrations are currently disabled by the Super Admin." };
  }

  const email = input.email.trim().toLowerCase();
  const username = input.username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");

  if (username.length < 3) {
    return { error: "Username must be at least 3 characters (letters, numbers, underscores)." };
  }

  const accounts = readAccounts();
  if (accounts.some((a) => a.email.toLowerCase() === email)) {
    return { error: "An account with this email already exists. Please sign in instead." };
  }
  if (accounts.some((a) => a.username.toLowerCase() === username)) {
    return { error: "That username is already taken. Please choose another one." };
  }

  const approvalStatus: ApprovalStatus = settings.requireApproval ? "pending" : "approved";

  const newAccount: StoredDemoAccount = {
    id: `demo-${crypto.randomUUID()}`,
    email,
    username,
    displayName: input.displayName.trim(),
    campusName: input.campusName?.trim() || null,
    address: null,
    phone: null,
    bio: input.bio?.trim() || null,
    creditsBalance: 100,
    xp: 0,
    level: 1,
    questsCompletedCount: 0,
    role: "user",
    approvalStatus,
    isSuspended: false,
    provider: "email",
    passwordHash: hashPassword(input.password),
    createdAt: new Date().toISOString(),
  };

  accounts.push(newAccount);
  writeAccounts(accounts);

  if (approvalStatus === "pending") {
    recordAuditLog({
      actorId: newAccount.id,
      actorEmail: newAccount.email,
      actorRole: "user",
      action: "USER_REGISTERED_PENDING",
      targetUserId: newAccount.id,
      targetEmail: newAccount.email,
      details: `New registration @${newAccount.username} queued for Super Admin approval.`,
    });
  }

  return {
    user: toPublicUser(newAccount),
    pendingApproval: approvalStatus === "pending",
  };
}

export function authenticateDemoAccount(input: {
  email: string;
  password: string;
}): { user?: DemoUser; error?: string; status?: number } {
  const email = input.email.trim().toLowerCase();
  const accounts = readAccounts();
  const found = accounts.find((a) => a.email.toLowerCase() === email);

  if (!found) {
    return {
      error: "No account found with this email. Please create an account first.",
      status: 401,
    };
  }

  if (!verifyPassword(input.password, found.passwordHash)) {
    return { error: "Incorrect password. Please check your password and try again.", status: 401 };
  }

  const approvalStatus = found.approvalStatus ?? "approved";
  if (approvalStatus === "pending") {
    return {
      error: "Your account is pending Super Admin approval. Please wait for an administrator to approve your registration.",
      status: 403,
    };
  }
  if (approvalStatus === "rejected") {
    return {
      error: "Your registration request was declined by an administrator.",
      status: 403,
    };
  }
  if (found.isSuspended) {
    return {
      error: found.suspendReason
        ? `Your account has been suspended: ${found.suspendReason}`
        : "Your account has been suspended by an administrator.",
      status: 403,
    };
  }

  const settings = getSystemSettings();
  if (settings.maintenanceMode && !isAdminRole(found.role)) {
    return {
      error: settings.maintenanceMessage || "SideQuest is currently in Maintenance Mode.",
      status: 503,
    };
  }

  return { user: toPublicUser(found) };
}

export function authenticateDemoOAuth(provider: string): DemoUser {
  const cleanProvider = provider.toLowerCase();
  const email = `demo.${cleanProvider}@sidequest.local`;
  const accounts = readAccounts();
  const existing = accounts.find((a) => a.email === email);
  if (existing) {
    return toPublicUser(existing);
  }

  const label = cleanProvider.charAt(0).toUpperCase() + cleanProvider.slice(1);
  const created: StoredDemoAccount = {
    id: `demo-${cleanProvider}`,
    email,
    username: `${cleanProvider}_hero`,
    displayName: `${label} Hero`,
    campusName: "Campus Community",
    address: null,
    phone: null,
    bio: `Signed in with ${label}. Ready for SideQuests!`,
    creditsBalance: 100,
    xp: 0,
    level: 1,
    questsCompletedCount: 0,
    role: "user",
    approvalStatus: "approved",
    isSuspended: false,
    provider: cleanProvider,
    passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
    createdAt: new Date().toISOString(),
  };
  accounts.push(created);
  writeAccounts(accounts);
  return toPublicUser(created);
}

export function updateDemoAccount(input: {
  id: string;
  email: string;
  displayName: string;
  campusName?: string | null;
  address?: string | null;
  phone?: string | null;
  bio?: string | null;
}): { user?: DemoUser; error?: string } {
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === input.id || a.email === input.email);
  const cleanName = input.displayName.trim();
  if (cleanName.length < 2) {
    return { error: "Full name must be at least 2 characters." };
  }

  if (idx === -1) {
    return { error: "Account not found. Please sign in again." };
  }

  const existing = accounts[idx]!;
  const updated: StoredDemoAccount = {
    ...existing,
    displayName: cleanName,
    campusName: input.campusName?.trim() || null,
    address: input.address?.trim() || null,
    phone: input.phone?.trim() || null,
    bio: input.bio?.trim() || null,
  };
  accounts[idx] = updated;
  writeAccounts(accounts);
  return { user: toPublicUser(updated) };
}

export function setDemoAccountCredits(userId: string, creditsBalance: number): DemoUser | null {
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) return null;
  const updated: StoredDemoAccount = {
    ...accounts[idx]!,
    creditsBalance: Math.max(0, creditsBalance),
  };
  accounts[idx] = updated;
  writeAccounts(accounts);
  return toPublicUser(updated);
}

export function findDemoAccountByUsername(username: string): DemoUser | null {
  const clean = username.trim().toLowerCase().replace(/^@/, "");
  const accounts = readAccounts();
  const found = accounts.find((a) => a.username.toLowerCase() === clean);
  return found ? toPublicUser(found) : null;
}

export function getDemoAccountById(id: string): DemoUser | null {
  const accounts = readAccounts();
  const found = accounts.find((a) => a.id === id);
  return found ? toPublicUser(found) : null;
}

export function listAllDemoAccounts(): AdminUserRecord[] {
  return readAccounts()
    .map(toAdminRecord)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function approveDemoAccount(
  actor: DemoUser,
  targetUserId: string,
): { user?: AdminUserRecord; error?: string } {
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) return { error: "User not found." };
  const target = accounts[idx]!;
  target.approvalStatus = "approved";
  accounts[idx] = target;
  writeAccounts(accounts);
  recordAuditLog({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "USER_APPROVED",
    targetUserId: target.id,
    targetEmail: target.email,
    details: `Approved registration for ${target.displayName} (@${target.username}).`,
  });
  return { user: toAdminRecord(target) };
}

export function rejectDemoAccount(
  actor: DemoUser,
  targetUserId: string,
): { user?: AdminUserRecord; error?: string } {
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) return { error: "User not found." };
  const target = accounts[idx]!;
  if (normalizeRole(target.role) === "super_admin") {
    return { error: "Cannot reject a Super Admin account." };
  }
  target.approvalStatus = "rejected";
  accounts[idx] = target;
  writeAccounts(accounts);
  recordAuditLog({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "USER_REJECTED",
    targetUserId: target.id,
    targetEmail: target.email,
    details: `Rejected registration for ${target.displayName} (@${target.username}).`,
  });
  return { user: toAdminRecord(target) };
}

export function adminUpdateDemoAccount(
  actor: DemoUser,
  targetUserId: string,
  patch: {
    displayName?: string;
    email?: string;
    campusName?: string | null;
    bio?: string | null;
  },
): { user?: AdminUserRecord; error?: string } {
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) return { error: "User not found." };
  const target = accounts[idx]!;
  if (normalizeRole(target.role) !== "user" && actor.role !== "super_admin") {
    return { error: "Only Super Admin can edit administrator accounts." };
  }

  if (patch.email) {
    const cleanEmail = patch.email.trim().toLowerCase();
    if (
      cleanEmail !== target.email.toLowerCase() &&
      accounts.some((a) => a.id !== targetUserId && a.email.toLowerCase() === cleanEmail)
    ) {
      return { error: "Another user already uses that email." };
    }
    target.email = cleanEmail;
  }
  if (patch.displayName && patch.displayName.trim().length >= 2) {
    target.displayName = patch.displayName.trim();
  }
  if (patch.campusName !== undefined) {
    target.campusName = patch.campusName?.trim() || null;
  }
  if (patch.bio !== undefined) {
    target.bio = patch.bio?.trim() || null;
  }

  accounts[idx] = target;
  writeAccounts(accounts);
  recordAuditLog({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "USER_UPDATED",
    targetUserId: target.id,
    targetEmail: target.email,
    details: `Updated profile details for ${target.displayName} (@${target.username}).`,
  });
  return { user: toAdminRecord(target) };
}

export function assignDemoAccountRole(
  actor: DemoUser,
  targetUserId: string,
  newRole: UserRole,
): { user?: AdminUserRecord; error?: string } {
  if (actor.role !== "super_admin") {
    return { error: "Only Super Admin can assign or change user roles." };
  }
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) return { error: "User not found." };
  const target = accounts[idx]!;
  if (target.id === actor.id && newRole !== "super_admin") {
    return { error: "Super Admin cannot demote their own active account." };
  }
  const prevRole = normalizeRole(target.role);
  target.role = newRole;
  accounts[idx] = target;
  writeAccounts(accounts);
  recordAuditLog({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ROLE_CHANGED",
    targetUserId: target.id,
    targetEmail: target.email,
    details: `Changed role from ${prevRole} to ${newRole}.`,
  });
  return { user: toAdminRecord(target) };
}

export function toggleSuspendDemoAccount(
  actor: DemoUser,
  targetUserId: string,
  isSuspended: boolean,
  reason?: string,
): { user?: AdminUserRecord; error?: string } {
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) return { error: "User not found." };
  const target = accounts[idx]!;
  if (target.id === actor.id) {
    return { error: "You cannot suspend your own account." };
  }
  if (normalizeRole(target.role) === "super_admin" && actor.role !== "super_admin") {
    return { error: "Only Super Admin can modify another Super Admin." };
  }
  const cleanReason = reason?.trim() || "";
  if (isSuspended && cleanReason.length < 3) {
    return { error: "Please provide a reason for suspending this account." };
  }
  target.isSuspended = isSuspended;
  target.suspendReason = isSuspended ? cleanReason : null;
  accounts[idx] = target;
  writeAccounts(accounts);
  recordAuditLog({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: isSuspended ? "USER_SUSPENDED" : "USER_UNSUSPENDED",
    targetUserId: target.id,
    targetEmail: target.email,
    details: isSuspended
      ? `Suspended @${target.username}. Reason: ${cleanReason}`
      : `Reactivated account @${target.username}.`,
  });
  return { user: toAdminRecord(target) };
}

export function removeDemoAccount(
  actor: DemoUser,
  targetUserId: string,
  reason: string,
): { error?: string } {
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) {
    return { error: "Please provide a reason for removing this account." };
  }
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) return { error: "User not found." };
  const target = accounts[idx]!;
  if (target.id === actor.id || target.email.toLowerCase() === actor.email.toLowerCase()) {
    return { error: "You cannot remove your own active account." };
  }
  if (normalizeRole(target.role) === "super_admin") {
    return { error: "The Super Admin account is protected and cannot be removed." };
  }
  if (normalizeRole(target.role) !== "user" && actor.role !== "super_admin") {
    return { error: "Only Super Admin can remove an administrator account." };
  }
  accounts.splice(idx, 1);
  writeAccounts(accounts);
  recordAuditLog({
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

export function forceResetDemoPassword(
  actor: DemoUser,
  targetUserId: string,
  newPassword: string,
): { error?: string } {
  if (newPassword.length < 8) {
    return { error: "New password must be at least 8 characters." };
  }
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) return { error: "User not found." };
  const target = accounts[idx]!;
  if (normalizeRole(target.role) !== "user" && actor.role !== "super_admin") {
    return { error: "Only Super Admin can force-reset an administrator password." };
  }
  target.passwordHash = hashPassword(newPassword);
  accounts[idx] = target;
  writeAccounts(accounts);
  recordAuditLog({
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PASSWORD_FORCE_RESET",
    targetUserId: target.id,
    targetEmail: target.email,
    details: `Force-reset password with salted scrypt hash for @${target.username}.`,
  });
  return {};
}
