import { DEMO_USER_COOKIE, isAdminRole, type DemoUser } from "@/lib/demo-auth";
import { verifyDemoUserCookie } from "@/lib/demo-session";
import { getDemoAccountById } from "@/lib/demo-store";
import { getActorFromSupabase } from "@/lib/supabase/server";

export async function getActorFromRequest(request: Request): Promise<DemoUser | null> {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${DEMO_USER_COOKIE}=([^;]+)`));
  const parsed = verifyDemoUserCookie(match ? decodeURIComponent(match[1]!) : null);
  if (parsed) {
    return getDemoAccountById(parsed.id) ?? parsed;
  }

  return await getActorFromSupabase();
}

export async function getAdminActorFromRequest(request: Request): Promise<DemoUser | null> {
  const actor = await getActorFromRequest(request);
  if (!actor) return null;
  if (actor.isSuspended || actor.approvalStatus !== "approved") return null;
  if (!isAdminRole(actor.role)) return null;
  return actor;
}
