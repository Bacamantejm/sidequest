import { cache } from "react";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Profile } from "@sidequest/shared";
import { DEMO_USER_COOKIE, isAdminRole, normalizeRole, type DemoUser } from "@/lib/demo-auth";
import { verifyDemoUserCookie } from "@/lib/demo-session";
import { getDemoAccountById } from "@/lib/demo-store";

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return fetch(input, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(8000),
  });
}

export async function createServerSupabaseClient() {
  if (process.env.NEXT_PUBLIC_DEMO_AUTH === "true") {
    return null;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey || url.includes("your-project-ref")) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    global: { fetch: fetchWithTimeout },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Component read-only cookie store; middleware refreshes sessions.
        }
      },
    },
  });
}

export const getCurrentSession = cache(
  async (): Promise<{
    userId: string | null;
    profile: Profile | null;
    demoUser: DemoUser | null;
    supabaseActor: DemoUser | null;
  }> => {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user) {
        const { data: profileRow } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", userData.user.id)
          .single();
        const appRole = userData.user.app_metadata?.role as string | undefined;
        const meta = userData.user.user_metadata ?? {};
        const fallbackUsername =
          (typeof meta.username === "string" && meta.username) ||
          userData.user.email?.split("@")[0] ||
          "user";
        const fallbackDisplayName =
          (typeof meta.display_name === "string" && meta.display_name) ||
          fallbackUsername;
        const nowIso = userData.user.created_at || new Date().toISOString();
        const baseProfile: Profile = (profileRow as Profile | null) ?? {
          id: userData.user.id,
          username: fallbackUsername,
          display_name: fallbackDisplayName,
          avatar_url: null,
          bio: "",
          role: "user",
          is_campus_verified: false,
          campus_name: null,
          school_email: null,
          credits_balance: 100,
          xp: 0,
          level: 1,
          quests_completed_count: 0,
          is_suspended: false,
          created_at: nowIso,
          updated_at: nowIso,
        };
        const resolvedRole = (
          appRole && isAdminRole(appRole) ? appRole : baseProfile.role
        ) as Profile["role"];
        const rawApproval =
          (userData.user.app_metadata?.approval_status as string | undefined) ??
          (meta.approval_status as string | undefined);
        const approvalStatus = isAdminRole(resolvedRole)
          ? "approved"
          : rawApproval === "pending" || rawApproval === "rejected"
            ? rawApproval
            : "approved";
        const mergedProfile: Profile = { ...baseProfile, role: resolvedRole };
        const supabaseActor: DemoUser = {
          id: userData.user.id,
          email: userData.user.email || `${mergedProfile.username}@sidequest.local`,
          username: mergedProfile.username,
          displayName: mergedProfile.display_name,
          campusName: mergedProfile.campus_name || "SideQuest HQ",
          address: null,
          phone: null,
          bio: mergedProfile.bio || "",
          creditsBalance: mergedProfile.credits_balance ?? 0,
          xp: mergedProfile.xp ?? 0,
          level: mergedProfile.level ?? 1,
          questsCompletedCount: mergedProfile.quests_completed_count ?? 0,
          role: normalizeRole(resolvedRole),
          approvalStatus,
          isSuspended: mergedProfile.is_suspended ?? false,
          provider: (userData.user.app_metadata?.provider as string | undefined) || "email",
        };
        return {
          userId: userData.user.id,
          profile: mergedProfile,
          demoUser: null,
          supabaseActor,
        };
      }
      return { userId: null, profile: null, demoUser: null, supabaseActor: null };
    }

    const cookieStore = await cookies();
    const parsedDemo = verifyDemoUserCookie(cookieStore.get(DEMO_USER_COOKIE)?.value);
    const demoUser = parsedDemo ? (getDemoAccountById(parsedDemo.id) ?? parsedDemo) : null;
    return { userId: demoUser?.id ?? null, profile: null, demoUser, supabaseActor: null };
  },
);

export const getActorFromSupabase = cache(async (): Promise<DemoUser | null> => {
  const { supabaseActor } = await getCurrentSession();
  return supabaseActor;
});

export async function getAdminActorFromSupabase(): Promise<DemoUser | null> {
  const actor = await getActorFromSupabase();
  if (!actor || !isAdminRole(actor.role)) return null;
  return actor;
}
