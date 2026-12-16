export const DEMO_USER_COOKIE = "sq_demo_user";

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
  role: "user" | "moderator" | "admin";
  provider: string;
}

export function encodeDemoUser(user: DemoUser): string {
  return encodeURIComponent(JSON.stringify(user));
}

export function parseDemoUser(raw?: string | null): DemoUser | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<DemoUser>;
    if (!parsed.displayName || !parsed.email) return null;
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
      role:
        parsed.role === "admin" || parsed.role === "moderator" ? parsed.role : "user",
      provider: parsed.provider || "email",
    };
  } catch {
    return null;
  }
}
