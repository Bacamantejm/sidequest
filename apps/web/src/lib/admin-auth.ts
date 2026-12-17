import { DEMO_USER_COOKIE, isAdminRole, type DemoUser } from "@/lib/demo-auth";
import { verifyDemoUserCookie } from "@/lib/demo-session";
import { getDemoAccountById } from "@/lib/demo-store";
import { getAdminActorFromSupabase } from "@/lib/supabase/server";

export async function getAdminActorFromRequest(request: Request): Promise<DemoUser | null> {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${DEMO_USER_COOKIE}=([^;]+)`));
  const parsed = verifyDemoUserCookie(match ? decodeURIComponent(match[1]!) : null);
  if (parsed) {
    const fresh = getDemoAccountById(parsed.id) ?? parsed;
    if (fresh.isSuspended || fresh.approvalStatus !== "approved") return null;
    if (!isAdminRole(fresh.role)) return null;
    return fresh;
  }

  return await getAdminActorFromSupabase();
}
