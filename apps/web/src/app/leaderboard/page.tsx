import type { Metadata } from "next";
import { BADGE_DEFINITIONS, type LeaderboardEntry } from "@sidequest/shared";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEMO_LEADERBOARD } from "@/lib/demo-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Neighbor Heroes & Badges | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const supabase = await createServerSupabaseClient();
  let leaderboard: LeaderboardEntry[] = DEMO_LEADERBOARD;

  if (supabase) {
    const { data } = await supabase.rpc("get_weekly_neighbor_leaderboard", { p_limit: 20 });
    if (data && data.length > 0) {
      leaderboard = data as LeaderboardEntry[];
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Neighbor Hero of the Week</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Rolling 7-day ranking based on completed quests, Team-Up bonuses, and Happy-Helper
          Stickers.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Weekly Leaderboard</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="visually-hidden">
                Weekly Neighbor Hero Leaderboard ranking top helpers by XP and quests completed
              </caption>
              <thead>
                <tr className="border-b text-xs uppercase text-muted-foreground">
                  <th scope="col" className="py-3 pr-4">Rank</th>
                  <th scope="col" className="py-3 pr-4">Helper</th>
                  <th scope="col" className="py-3 pr-4">Level</th>
                  <th scope="col" className="py-3 pr-4">Quests</th>
                  <th scope="col" className="py-3 pr-4">Stickers</th>
                  <th scope="col" className="py-3">Weekly XP</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((entry, idx) => (
                  <tr key={entry.id} className="border-b last:border-0">
                    <td className="py-3.5 pr-4 font-bold">
                      {idx === 0 ? "👑 #1" : idx === 1 ? "🥈 #2" : idx === 2 ? "🥉 #3" : `#${idx + 1}`}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="font-semibold">{entry.display_name}</span>{" "}
                      <span className="text-xs text-muted-foreground">@{entry.username}</span>{" "}
                      {entry.is_campus_verified ? <Badge variant="accent">🎓 Verified</Badge> : null}
                    </td>
                    <td className="py-3.5 pr-4">Lv. {entry.level}</td>
                    <td className="py-3.5 pr-4">{entry.weekly_quests_completed}</td>
                    <td className="py-3.5 pr-4">🌟 {entry.stickers_count}</td>
                    <td className="py-3.5 font-bold text-primary">{entry.weekly_xp} XP</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <section aria-labelledby="badges-heading" className="flex flex-col gap-4">
        <h2 id="badges-heading" className="text-2xl font-bold tracking-tight">
          Level-Up Badges
        </h2>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
          {BADGE_DEFINITIONS.map((badge) => (
            <Card key={badge.id}>
              <CardHeader>
                <div className="text-3xl" aria-hidden="true">
                  {badge.icon}
                </div>
                <CardTitle className="mt-1 text-base">{badge.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{badge.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
