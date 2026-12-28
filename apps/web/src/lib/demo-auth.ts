export const DEMO_USER_COOKIE = "sq_demo_user";

export type UserRole = "super_admin" | "admin" | "moderator" | "user";
export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface DemoUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  campusName: string | null;
  address: string | null;
  phone: string | null;
  bio: string | null;
  creditsBalance: number;
  xp: number;
  level: number;
  questsCompletedCount: number;
  role: UserRole;
  approvalStatus: ApprovalStatus;
  isSuspended: boolean;
  suspendReason?: string | null;
  provider: string;
}

export function normalizeRole(role?: string | null): UserRole {
  if (role === "super_admin") return "super_admin";
  if (role === "admin") return "admin";
  if (role === "moderator") return "moderator";
  return "user";
}

export function isAdminRole(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "admin";
}

export function isModeratorOrAdminRole(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "admin" || r === "moderator";
}

export function encodeDemoUser(user: DemoUser): string {
  return encodeURIComponent(JSON.stringify(user));
}

export function parseDemoUser(raw?: string | null): DemoUser | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<DemoUser>;
    if (!parsed.displayName || !parsed.email) return null;
    const approvalStatus: ApprovalStatus =
      parsed.approvalStatus === "pending" || parsed.approvalStatus === "rejected"
        ? parsed.approvalStatus
        : "approved";
    return {
      id: parsed.id || "demo-user",
      email: parsed.email,
      username: parsed.username || parsed.email.split("@")[0] || "hero",
      displayName: parsed.displayName,
      campusName: parsed.campusName ?? null,
      address: parsed.address ?? null,
      phone: parsed.phone ?? null,
      bio: parsed.bio ?? null,
      creditsBalance: typeof parsed.creditsBalance === "number" ? parsed.creditsBalance : 100,
      xp: typeof parsed.xp === "number" ? parsed.xp : 0,
      level: typeof parsed.level === "number" ? parsed.level : 1,
      questsCompletedCount:
        typeof parsed.questsCompletedCount === "number" ? parsed.questsCompletedCount : 0,
      role: normalizeRole(parsed.role),
      approvalStatus,
      isSuspended: Boolean(parsed.isSuspended),
      provider: parsed.provider || "email",
    };
  } catch {
    return null;
  }
}
