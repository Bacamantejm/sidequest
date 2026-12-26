import Link from "next/link";
import type { Quest } from "@sidequest/shared";
import { createServerSupabaseClient, getCurrentSession } from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/demo-auth";
import { getAllDemoQuests } from "@/lib/demo-quests-store";
import { QuestBoard } from "@/components/quest-board";
import { HeroCountdown } from "@/components/hero-countdown";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [supabase, session] = await Promise.all([
    createServerSupabaseClient(),
    getCurrentSession(),
  ]);
  const userRole = session.demoUser?.role ?? session.profile?.role ?? "user";
  const isAdmin = isAdminRole(userRole);
  let quests: Quest[] = supabase ? [] : getAllDemoQuests();

  if (supabase) {
    const { data } = await supabase
      .from("quests")
      .select(
        "*, poster:profiles!quests_poster_id_fkey(id, username, display_name, avatar_url, is_campus_verified, level)",
      )
      .in("status", ["open", "in_progress"])
      .order("created_at", { ascending: false })
      .limit(40);

    if (data && data.length > 0) {
      quests = data as Quest[];
    }
  }

  const openCount = quests.filter((q) => q.status === "open").length;

  return (
    <div className="flex flex-col gap-7 sm:gap-10">
      {/* Seamless Editorial Hero blended into SideQuest's 60-30-10 palette */}
      <section className="relative overflow-hidden border-b pb-7 pt-1 sm:pb-10 sm:pt-2 md:pb-12 md:pt-4">
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12 md:gap-8 lg:gap-10">
          {/* Left Column */}
          <div className="flex flex-col items-start gap-3 sm:gap-4 md:col-span-6">
            <span className="hidden items-center rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground sm:inline-flex">
              Campus &amp; Community Micro-Quests
            </span>

            <h1 className="font-display text-[2.25rem] font-bold leading-[1.06] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Unleashing
              <span className="block text-primary">Everyday</span>
              <span className="block text-primary">SideQuests</span>
            </h1>

            <p className="text-xs font-semibold text-muted-foreground sm:text-base sm:text-foreground">
              Campus Verified{" "}
              <span className="text-success">• Safe Talk &amp; Treat Jar</span>
            </p>

            <div className="mt-1 grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-3">
              {isAdmin ? (
                <Link href="/admin" tabIndex={-1} className="w-full sm:w-auto">
                  <Button className="w-full rounded-xl px-5 font-semibold sm:w-auto sm:px-6">
                    {userRole === "super_admin" ? "Admin Console" : "Admin Console"}
                  </Button>
                </Link>
              ) : (
                <Link href="/quests/new" tabIndex={-1} className="w-full sm:w-auto">
                  <Button className="w-full rounded-xl px-5 font-semibold sm:w-auto sm:px-6">
                    Post Quest
                  </Button>
                </Link>
              )}
              <Link href="/leaderboard" tabIndex={-1} className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  className="w-full rounded-xl bg-card px-5 font-semibold hover:bg-muted sm:w-auto sm:px-6"
                >
                  Neighbor Heroes
                </Button>
              </Link>
            </div>

            <HeroCountdown openCount={openCount} />
          </div>

          {/* Mobile Compact 3-Portrait Gallery Strip (keeps hero crisp & reveals Quest Board faster) */}
          <div className="grid grid-cols-3 gap-2.5 md:hidden">
            <div className="overflow-hidden rounded-2xl border-2 border-card bg-accent shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/hero/hero-1.jpg"
                alt="Happy student helper"
                className="aspect-[4/4.4] h-full w-full object-cover object-top"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border-2 border-card bg-secondary shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/hero/hero-2.jpg"
                alt="Friendly campus peer"
                className="aspect-[4/4.4] h-full w-full object-cover object-top"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border-2 border-card bg-card shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/hero/hero-3.jpg"
                alt="Smiling SideQuest member"
                className="aspect-[4/4.4] h-full w-full object-cover object-top"
              />
            </div>
          </div>

          {/* Desktop Pill-Shaped Portrait Collage in SideQuest Palette */}
          <div className="relative mx-auto hidden w-full max-w-lg items-center justify-center md:col-span-6 md:flex">
            {/* Soft ambient glow blending into page canvas */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 -z-10 rounded-full bg-primary/10 blur-3xl"
            />

            {/* Top-left warm peach starburst */}
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              className="pointer-events-none absolute left-2 top-2 h-14 w-14 text-amber-500/80 sm:left-4"
            >
              <path
                fill="currentColor"
                d="M32 4l5.2 17.5L54 14l-9.2 15.6L60 38l-17.6 2.8L46 58l-14-11.8L18 58l3.6-17.2L4 38l15.2-8.4L10 14l16.8 7.5z"
              />
            </svg>

            {/* Primary violet squiggle doodle */}
            <svg
              aria-hidden="true"
              viewBox="0 0 180 60"
              fill="none"
              className="pointer-events-none absolute left-0 top-[34%] z-10 h-14 w-40 text-primary"
            >
              <path
                d="M6 34c8-20 18-20 18 2 0 18-10 18-10 0 0-22 20-24 22 0 2 18-10 18-10 0 0-22 22-22 24 0 2 18-10 18-10 0 0-20 26-20 40-10"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>

            {/* Bottom-left mint accent star */}
            <svg
              aria-hidden="true"
              viewBox="0 0 40 40"
              className="pointer-events-none absolute bottom-14 left-6 h-8 w-8 text-success/75"
            >
              <path
                fill="currentColor"
                d="M20 2l3.5 11.5L35 9l-6 10.2L38 25l-11.5 1.8L29 38l-9-7.6L11 38l2.5-11.2L2 25l9-5.8L5 9l11.5 4.5z"
              />
            </svg>

            {/* Bottom-right radial burst doodle */}
            <svg
              aria-hidden="true"
              viewBox="0 0 80 80"
              fill="none"
              className="pointer-events-none absolute bottom-2 right-[32%] z-10 h-16 w-16 text-foreground/75"
            >
              <path
                d="M40 12v14M56 16l-7 12M68 28l-12 7M68 48l-12-4M58 64l-8-10M40 68V54M22 64l8-10"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>

            <div className="grid grid-cols-12 items-center gap-4">
              {/* Center-left primary-tinted pill */}
              <div className="col-span-7 pt-10">
                <div className="sq-float relative aspect-[3/4.3] overflow-hidden rounded-full border-4 border-card bg-secondary shadow-soft">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/hero/hero-1.jpg"
                    alt="Happy student helper"
                    className="h-full w-full object-cover object-top"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-primary/10 mix-blend-multiply"
                  />
                </div>
              </div>

              {/* Right stacked pills */}
              <div className="col-span-5 flex flex-col gap-5">
                <div className="sq-float-slow relative aspect-[3/3.9] overflow-hidden rounded-full border-4 border-card bg-primary/15 shadow-soft">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/hero/hero-2.jpg"
                    alt="Friendly campus peer"
                    className="h-full w-full object-cover object-top"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-primary/10 mix-blend-multiply"
                  />
                </div>
                <div className="relative aspect-[3/3.9] overflow-hidden rounded-full border-4 border-card bg-accent shadow-soft">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/hero/hero-3.jpg"
                    alt="Smiling SideQuest member"
                    className="h-full w-full object-cover object-top"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-accent/20 mix-blend-multiply"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-step Workflow Strip: smooth continuous marquee on mobile, clean 3-col grid on sm+ */}
      {!isAdmin ? (
        <section aria-label="How SideQuest works">
          {/* Mobile moving low-noise ticker */}
          <div className="sq-marquee-wrap -mx-4 overflow-hidden py-0.5 sm:hidden">
            <div className="sq-marquee-track gap-2.5 px-2.5">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex shrink-0 items-center gap-2.5" aria-hidden={dup === 1}>
                  <div className="flex items-center gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 shadow-soft">
                    <span className="font-mono text-xs font-bold text-primary">01</span>
                    <span className="whitespace-nowrap text-xs font-semibold text-foreground">
                      Post or Pick
                    </span>
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      Tasks &amp; skill swaps
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 shadow-soft">
                    <span className="font-mono text-xs font-bold text-primary">02</span>
                    <span className="whitespace-nowrap text-xs font-semibold text-foreground">
                      Safe Talk Box
                    </span>
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      Live chat &amp; protected holds
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 shadow-soft">
                    <span className="font-mono text-xs font-bold text-primary">03</span>
                    <span className="whitespace-nowrap text-xs font-semibold text-foreground">
                      Earn &amp; Cash Out
                    </span>
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      GCash, Maya &amp; XP
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Desktop clean 3-column strip */}
          <div className="hidden grid-cols-3 gap-3 sm:grid">
            <div className="rounded-xl border bg-card p-4 shadow-soft">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
                01 • Post or Pick
              </p>
              <p className="mt-1 text-sm font-bold text-foreground">Share a Task or Skill Swap</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Offer Treat Jar Credits, cash handoff, or peer skill swaps.
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4 shadow-soft">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
                02 • Safe Talk Box
              </p>
              <p className="mt-1 text-sm font-bold text-foreground">Chat &amp; Coordinate Live</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Match with verified peers using Promise Timers and Treat Jar holds.
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4 shadow-soft">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
                03 • Earn &amp; Cash Out
              </p>
              <p className="mt-1 text-sm font-bold text-foreground">Withdraw via GCash or Maya</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Complete quests, earn XP, and cash out directly.
              </p>
            </div>
          </div>
        </section>
      ) : null}

      <QuestBoard initialQuests={quests} isAdmin={isAdmin} />
    </div>
  );
}
