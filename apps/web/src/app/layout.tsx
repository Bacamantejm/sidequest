import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Alata, Instrument_Sans, Source_Code_Pro } from "next/font/google";
import { getCurrentSession } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { SplashLoader } from "@/components/splash-loader";
import { PageTransition, ScrollEffects } from "@/components/motion-shell";
import "./globals.css";
import "./motion.css";

const display = Alata({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});
const body = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});
const mono = Source_Code_Pro({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#4214D1",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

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
  const { profile, demoUser } = await getCurrentSession();

  const displayName = profile?.display_name ?? demoUser?.displayName ?? null;
  const creditsBalance = profile?.credits_balance ?? demoUser?.creditsBalance ?? null;
  const isCampusVerified = profile?.is_campus_verified ?? false;
  const isModerator =
    profile?.role === "moderator" ||
    profile?.role === "admin" ||
    demoUser?.role === "moderator" ||
    demoUser?.role === "admin";

  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <ScrollEffects />
        <SplashLoader />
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
        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-28 sm:px-6 sm:py-8 md:pb-10"
        >
          <PageTransition>{children}</PageTransition>
        </main>
        <footer className="hidden border-t bg-card py-6 text-xs text-muted-foreground md:block">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6">
            <span>
              SideQuest — Friendly campus &amp; community micro-quests. Built with Next.js, Tailwind
              CSS &amp; Supabase.
            </span>
            <nav aria-label="Footer" className="flex gap-5 font-semibold text-foreground">
              <Link href="/moderation" className="hover:text-primary">
                Safety Moderation Queue
              </Link>
              <Link href="/leaderboard" className="hover:text-primary">
                Neighbor Heroes
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
