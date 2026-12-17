import { DEMO_USER_COOKIE, isAdminRole, type DemoUser } from "@/lib/demo-auth";
import { verifyDemoUserCookie } from "@/lib/demo-session";
import { getDemoAccountById } from "@/lib/demo-store";

export function getAdminActorFromRequest(request: Request): DemoUser | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${DEMO_USER_COOKIE}=([^;]+)`));
  const parsed = verifyDemoUserCookie(match ? decodeURIComponent(match[1]!) : null);
  if (!parsed) return null;
  const fresh = getDemoAccountById(parsed.id) ?? parsed;
  if (fresh.isSuspended || fresh.approvalStatus !== "approved") return null;
  if (!isAdminRole(fresh.role)) return null;
  return fresh;
}
