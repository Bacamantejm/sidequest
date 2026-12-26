import type { Metadata } from "next";
import { type LeaderboardEntry } from "@sidequest/shared";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEMO_HERO_SPOTLIGHTS, DEMO_LEADERBOARD } from "@/lib/demo-data";
import { LeaderboardClient } from "@/components/leaderboard-client";

export const metadata: Metadata = {
  title: "Neighbor Heroes | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const supabase = await createServerSupabaseClient();
  let leaderboard: LeaderboardEntry[] = supabase ? [] : DEMO_LEADERBOARD;
  const spotlights = supabase ? {} : DEMO_HERO_SPOTLIGHTS;

  if (supabase) {
    const { data } = await supabase.rpc("get_weekly_neighbor_leaderboard", { p_limit: 20 });
    if (data && data.length > 0) {
      leaderboard = (data as LeaderboardEntry[]).filter(
        (entry) => entry.weekly_xp > 0 || entry.weekly_quests_completed > 0,
      );
    }
  }

  const totalQuests = leaderboard.reduce((sum, e) => sum + e.weekly_quests_completed, 0);
  const totalXp = leaderboard.reduce((sum, e) => sum + e.weekly_xp, 0);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-5 border-b border-border/80 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="sq-pulse-dot h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            <span>Last 7 days</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Neighbor Heroes</h1>
          <p className="hidden text-sm text-muted-foreground sm:block">
            Weekly rankings by XP, completed quests, and helper stickers.
          </p>
        </div>

        <dl className="grid grid-cols-3 divide-x divide-border rounded-xl border bg-card/80 px-1 py-2.5 sm:min-w-[300px] sm:px-2 sm:py-3">
          <div className="px-2 sm:px-3">
            <dt className="text-[11px] font-medium text-muted-foreground">Heroes</dt>
            <dd className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground sm:text-lg">
              {leaderboard.length}
            </dd>
          </div>
          <div className="px-2 sm:px-3">
            <dt className="text-[11px] font-medium text-muted-foreground">Quests</dt>
            <dd className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground sm:text-lg">
              {totalQuests}
            </dd>
          </div>
          <div className="px-2 sm:px-3">
            <dt className="text-[11px] font-medium text-muted-foreground">Weekly XP</dt>
            <dd className="mt-0.5 font-mono text-base font-bold tabular-nums text-primary sm:text-lg">
              {totalXp.toLocaleString()}
            </dd>
          </div>
        </dl>
      </header>

      <LeaderboardClient leaderboard={leaderboard} spotlights={spotlights} />
    </div>
  );
}
