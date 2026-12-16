import type { Metadata } from "next";
import { BADGE_DEFINITIONS, type LeaderboardEntry } from "@sidequest/shared";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEMO_LEADERBOARD } from "@/lib/demo-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatar } from "@/components/ui/user-avatar";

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

  const topThree = leaderboard.slice(0, 3);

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
          Stickers.
        </p>
      </section>

      {/* Top 3 Podium Cards */}
      {topThree.length > 0 ? (
        <section aria-label="Top 3 Neighbor Heroes" className="sq-stagger grid grid-cols-1 gap-5 md:grid-cols-3">
          {topThree.map((hero, idx) => {
            const isFirst = idx === 0;
            return (
              <Card
                key={hero.id}
                className={
                  isFirst
                    ? "sq-lift relative overflow-hidden border-primary/30 p-6 text-center"
                    : "sq-lift relative overflow-hidden p-6 text-center"
                }
              >
                {isFirst ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 120 120"
                    className="pointer-events-none absolute right-0 top-0 h-24 w-24"
                  >
                    <defs>
                      <linearGradient id="podium-corner-1" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#4214D1" />
                        <stop offset="100%" stopColor="#6D4AFF" />
                      </linearGradient>
                    </defs>
                    <path d="M0 0 H120 V120 C112 52 68 8 0 0 Z" fill="url(#podium-corner-1)" />
                  </svg>
                ) : null}

                <div className="relative z-10 flex flex-col items-center gap-3">
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={
                        isFirst
                          ? "rounded-full bg-secondary px-3 py-0.5 font-mono text-xs font-bold text-secondary-foreground"
                          : "rounded-full bg-muted px-3 py-0.5 font-mono text-xs font-bold text-muted-foreground"
                      }
                    >
                      #{idx + 1} Hero
                    </span>
                    <span
                      className={
                        isFirst
                          ? "font-mono text-xs font-bold text-primary-foreground"
                          : "font-mono text-xs font-semibold text-muted-foreground"
                      }
                    >
                      Lv. {hero.level}
                    </span>
                  </div>

                  <UserAvatar
                    name={hero.display_name}
                    avatarUrl={hero.avatar_url}
                    className="mt-1 h-16 w-16 rounded-full border-2 border-primary/20 text-base shadow-sm"
                  />

                  <div>
                    <div className="flex items-center justify-center gap-1.5">
                      <h2 className="text-lg font-bold tracking-tight">{hero.display_name}</h2>
                      {hero.is_campus_verified ? <Badge variant="accent">Verified</Badge> : null}
                    </div>
                    <p className="text-xs text-muted-foreground">@{hero.username}</p>
                  </div>

                  <div className="mt-1 grid w-full grid-cols-3 gap-2 rounded-[10px] bg-muted/70 p-3 text-center">
                    <div>
                      <p className="text-[11px] font-medium text-muted-foreground">XP</p>
                      <p className="font-mono text-sm font-bold tabular-nums text-primary">
                        {hero.weekly_xp}
                      </p>
                    </div>
                    <div className="border-x">
                      <p className="text-[11px] font-medium text-muted-foreground">Quests</p>
                      <p className="font-mono text-sm font-bold tabular-nums">
                        {hero.weekly_quests_completed}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-muted-foreground">Stickers</p>
                      <p className="font-mono text-sm font-bold tabular-nums">
                        {hero.stickers_count}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>
      ) : null}

      {/* Full Weekly Leaderboard */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between border-b bg-card">
          <div>
            <CardTitle>Weekly Standings</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              All ranked helpers this week
            </p>
          </div>
          <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
            Updated live
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="visually-hidden">
                Weekly Neighbor Hero Leaderboard ranking top helpers by XP and quests completed
              </caption>
              <thead>
                <tr className="border-b bg-muted/60 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-5 py-3.5">Rank</th>
                  <th scope="col" className="px-5 py-3.5">Helper</th>
                  <th scope="col" className="px-5 py-3.5">Level</th>
                  <th scope="col" className="px-5 py-3.5">Quests</th>
                  <th scope="col" className="px-5 py-3.5">Stickers</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Weekly XP</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {leaderboard.map((entry, idx) => (
                  <tr key={entry.id} className="transition-colors hover:bg-muted/50">
                    <td className="px-5 py-4 font-mono font-bold tabular-nums text-primary">
                      #{idx + 1}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          name={entry.display_name}
                          avatarUrl={entry.avatar_url}
                          className="h-8 w-8 text-xs"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{entry.display_name}</span>
                          <span className="text-xs text-muted-foreground">@{entry.username}</span>
                          {entry.is_campus_verified ? <Badge variant="accent">Verified</Badge> : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs font-semibold tabular-nums">
                      Lv. {entry.level}
                    </td>
                    <td className="px-5 py-4 font-mono tabular-nums">
                      {entry.weekly_quests_completed}
                    </td>
                    <td className="px-5 py-4 font-mono tabular-nums">{entry.stickers_count}</td>
                    <td className="px-5 py-4 text-right font-mono font-bold tabular-nums text-primary">
                      {entry.weekly_xp} XP
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Level-Up Badges */}
      <section aria-labelledby="badges-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="badges-heading" className="text-2xl font-bold tracking-tight">
            Level-Up Badges
          </h2>
          <p className="text-sm text-muted-foreground">
            Milestones unlocked automatically as you complete quests and help peers.
          </p>
        </div>
        <div className="sq-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BADGE_DEFINITIONS.map((badge, idx) => (
            <Card key={badge.id} className="sq-lift flex flex-col justify-between gap-2 p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Milestone
                </span>
                <span className="font-mono text-xs font-semibold text-muted-foreground">
                  {String(idx + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="text-base font-bold">{badge.name}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">{badge.description}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
