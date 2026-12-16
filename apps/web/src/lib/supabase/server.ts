import { cache } from "react";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Profile } from "@sidequest/shared";
import { DEMO_USER_COOKIE, type DemoUser } from "@/lib/demo-auth";
import { verifyDemoUserCookie } from "@/lib/demo-session";
import { getDemoAccountById } from "@/lib/demo-store";

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return fetch(input, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(3000),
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
  }> => {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", userData.user.id)
          .single();
        return {
          userId: userData.user.id,
          profile: (profile as Profile | null) ?? null,
          demoUser: null,
        };
      }
      return { userId: null, profile: null, demoUser: null };
    }

    const cookieStore = await cookies();
    const parsedDemo = verifyDemoUserCookie(cookieStore.get(DEMO_USER_COOKIE)?.value);
    const demoUser = parsedDemo ? (getDemoAccountById(parsedDemo.id) ?? parsedDemo) : null;
    return { userId: demoUser?.id ?? null, profile: null, demoUser };
  },
);
