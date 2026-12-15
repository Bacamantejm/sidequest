import type { Metadata } from "next";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: "SideQuest — Peer-to-Peer Skill Sharing & Micro-Quests",
  description:
    "Post or accept everyday favors, Mobile Legends duos, 15-minute micro-jobs, and skill swaps with Safe Talk Box and Hold-the-Treat Jar escrow.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const configured = isSupabaseConfigured();
  let displayName: string | null = null;
  let creditsBalance: number | null = null;
  let isCampusVerified = false;
  let isModerator = false;

  if (configured) {
    const supabase = await createServerSupabaseClient();
    const { data: userData } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
    if (userData?.user && supabase) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, credits_balance, is_campus_verified, role")
        .eq("id", userData.user.id)
        .single();
      if (profile) {
        displayName = profile.display_name;
        creditsBalance = profile.credits_balance;
        isCampusVerified = profile.is_campus_verified;
        isModerator = profile.role === "moderator" || profile.role === "admin";
      }
    }
  }

  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main-content"
          className="visually-hidden fixed left-4 top-4 z-50 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow"
        >
          Skip to main content
        </a>
        <SiteHeader
          isConfigured={configured}
          userDisplayName={displayName}
          creditsBalance={creditsBalance}
          isCampusVerified={isCampusVerified}
          isModerator={isModerator}
        />
        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
          {children}
        </main>
        <footer className="border-t bg-card py-6 text-center text-xs text-muted-foreground">
          <div className="mx-auto max-w-6xl px-4">
            SideQuest — Friendly campus & community micro-quests. Built with Next.js, Expo &
            Supabase.
          </div>
        </footer>
      </body>
    </html>
  );
}
