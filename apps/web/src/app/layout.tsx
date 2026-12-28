import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { getActorFromSupabase, getCurrentSession } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { getSystemSettingsAsync } from "@/lib/admin-store";
import { isAdminRole } from "@/lib/demo-auth";
import { readSupabaseWalletMeta } from "@/lib/wallet-sync";
import { getDemoWalletSnapshot } from "@/lib/demo-wallet";
import { MaintenanceGate } from "@/components/maintenance-gate";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SplashLoader } from "@/components/splash-loader";
import { PageTransition, ScrollEffects } from "@/components/motion-shell";
import "./globals.css";
import "./motion.css";

const display = Space_Grotesk({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});
const body = Inter({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});
const mono = JetBrains_Mono({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#131525",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://sidequest-ten-khaki.vercel.app").replace(
  /\/$/,
  "",
);

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "SideQuest | Peer-to-Peer Skill Sharing & Micro-Quests",
  description:
    "Post or accept everyday favors, Mobile Legends duos, 15-minute micro-jobs, and skill swaps with Safe Talk Box and Hold-the-Treat Jar protection.",
  openGraph: {
    type: "website",
    siteName: "SideQuest",
    title: "SideQuest | Peer-to-Peer Skill Sharing & Micro-Quests",
    description:
      "Post or accept everyday favors, game duos, 15-minute tasks, and skill swaps with Safe Talk Box and Treat Jar protection.",
    url: appUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "SideQuest | Peer-to-Peer Skill Sharing & Micro-Quests",
    description:
      "Everyday favors, game duos, 15-minute tasks, and skill swaps backed by peer trust.",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const configured = isSupabaseConfigured();
  const { profile, demoUser } = await getCurrentSession();
  const actor = demoUser ?? (await getActorFromSupabase());

  const displayName = profile?.display_name ?? demoUser?.displayName ?? null;
  const creditsBalance = profile?.credits_balance ?? demoUser?.creditsBalance ?? null;
  const isCampusVerified = profile?.is_campus_verified ?? false;
  const userRole = demoUser?.role ?? profile?.role ?? "user";
  const isModerator = isAdminRole(userRole) || profile?.role === "moderator";
  const isPendingApproval = !isAdminRole(userRole) && actor?.approvalStatus === "pending";
  const systemSettings = await getSystemSettingsAsync();
  const walletMeta = actor ? await readSupabaseWalletMeta(actor.id) : null;
  const equippedFrame =
    walletMeta?.equippedFrame ?? (actor ? getDemoWalletSnapshot(actor).equippedFrame : null);

  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement;var t=localStorage.getItem("sq_theme");d.dataset.theme=(t==="light"||t==="dark")?t:"dark";var seen=sessionStorage.getItem("sq_site_intro_seen");var reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(!seen&&!reduced&&location.pathname!=="/auth/login"){d.dataset.sqIntro="1";}}catch(e){}})();`,
          }}
        />
      </head>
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
          userId={actor?.id ?? null}
          userDisplayName={displayName}
          creditsBalance={creditsBalance}
          isCampusVerified={isCampusVerified}
          isModerator={isModerator}
          userRole={userRole}
          equippedFrame={equippedFrame}
        />
        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-24 sm:px-6 sm:py-8 lg:pb-10"
        >
          {isPendingApproval ? (
            <div
              role="status"
              className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs font-medium text-primary"
            >
              <span>
                Your account is pending admin approval. You can browse quests and Neighbor Heroes,
                while posting quests and cash-outs are locked until approved.
              </span>
            </div>
          ) : null}
          <MaintenanceGate
            maintenanceMode={systemSettings.maintenanceMode}
            maintenanceMessage={systemSettings.maintenanceMessage}
            userRole={userRole}
          >
            <PageTransition>{children}</PageTransition>
          </MaintenanceGate>
        </main>
        <SiteFooter isSuperAdmin={isAdminRole(userRole)} isModerator={isModerator} />
      </body>
    </html>
  );
}
