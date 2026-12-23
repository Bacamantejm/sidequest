import type { Metadata } from "next";
import { type LeaderboardEntry } from "@sidequest/shared";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEMO_HERO_SPOTLIGHTS, DEMO_LEADERBOARD } from "@/lib/demo-data";
import { LeaderboardClient } from "@/components/leaderboard-client";
import { Badge } from "@/components/ui/badge";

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

  return (
    <div className="flex flex-col gap-10">
      {/* Editorial Header */}
      <section className="flex flex-col gap-2 border-b pb-6">
        <Badge variant="accent" className="self-start px-3 py-1">
          Rolling 7-Day Ranking
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Neighbor Hero of the Week
        </h1>
        <p className="max-w-prose text-sm text-muted-foreground sm:text-base">
          Top campus &amp; community helpers ranked by weekly XP, completed quests, and Happy-Helper
          Stickers. Click any hero to see their reviews and ranking breakdown.
        </p>
      </section>

      <LeaderboardClient leaderboard={leaderboard} spotlights={spotlights} />
    </div>
  );
}
