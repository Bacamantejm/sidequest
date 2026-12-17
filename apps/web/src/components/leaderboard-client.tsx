"use client";

import * as React from "react";
import { Award, ChevronRight, Sparkles, Star, Trophy, X } from "lucide-react";
import type { LeaderboardEntry } from "@sidequest/shared";
import type { HeroSpotlight } from "@/lib/demo-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

interface LeaderboardClientProps {
  leaderboard: LeaderboardEntry[];
  spotlights: Record<string, HeroSpotlight>;
}

interface SelectedHero {
  entry: LeaderboardEntry;
  rank: number;
}

function buildFallbackSpotlight(entry: LeaderboardEntry, rank: number): HeroSpotlight {
  return {
    bio: "Active SideQuest community helper ready for micro-missions and skill swaps.",
    campusName: entry.is_campus_verified ? "Campus Verified" : null,
    avgRating: 4.9,
    specialty: "Community Quests & Favors",
    rankReason: `Ranked #${rank} this week with ${entry.weekly_xp} XP across ${entry.weekly_quests_completed} completed quests and ${entry.stickers_count} Happy-Helper Stickers.`,
    badges: entry.is_campus_verified ? ["Campus Verified", "Neighbor Hero"] : ["Neighbor Hero"],
    reviews: [],
  };
}

export function LeaderboardClient({ leaderboard, spotlights }: LeaderboardClientProps) {
  const [selected, setSelected] = React.useState<SelectedHero | null>(null);
  const topThree = leaderboard.slice(0, 3);

  React.useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  const activeSpotlight = selected
    ? spotlights[selected.entry.id] ?? buildFallbackSpotlight(selected.entry, selected.rank)
    : null;

  return (
    <>
      {/* Top 3 Podium Cards */}
      {topThree.length > 0 ? (
        <section
          aria-label="Top 3 Neighbor Heroes"
          className="grid grid-cols-1 gap-5 md:grid-cols-3"
        >
          {topThree.map((hero, idx) => {
            const isFirst = idx === 0;
            const spotlight = spotlights[hero.id] ?? buildFallbackSpotlight(hero, idx + 1);
            return (
              <Card
                key={hero.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelected({ entry: hero, rank: idx + 1 })}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected({ entry: hero, rank: idx + 1 });
                  }
                }}
                style={{ "--sq-index": idx } as React.CSSProperties}
                aria-label={`View ${hero.display_name} ranking details and reviews`}
                className={cn(
                  "sq-reveal sq-lift group/hero relative cursor-pointer overflow-hidden p-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isFirst && "border-primary/35",
                )}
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
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={cn(
                        "rounded-full px-3 py-0.5 font-mono text-xs font-bold",
                        isFirst
                          ? "bg-secondary text-secondary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      #{idx + 1} Hero
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold shadow-sm",
                        isFirst
                          ? "border-primary/20 bg-white/95 text-primary"
                          : "border-primary/20 bg-primary/10 text-primary",
                      )}
                    >
                      Lv. {hero.level}
                    </span>
                  </div>

                  <UserAvatar
                    name={hero.display_name}
                    avatarUrl={hero.avatar_url}
                    className="mt-1 h-16 w-16 rounded-full border-2 border-primary/20 text-base shadow-sm transition-transform duration-300 group-hover/hero:scale-105"
                  />

                  <div>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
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

                  <div className="flex w-full items-center justify-between pt-1 text-xs font-semibold text-primary">
                    <span className="inline-flex items-center gap-1 text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                      {spotlight.avgRating.toFixed(1)} ({spotlight.reviews.length} reviews)
                    </span>
                    <span className="inline-flex items-center gap-0.5 transition-transform duration-200 group-hover/hero:translate-x-0.5">
                      Inspect <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>
      ) : null}

      {/* Full Weekly Leaderboard */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b bg-card">
          <div>
            <CardTitle>Weekly Standings</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Click any helper to see their ranking breakdown, badges, and peer reviews
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-muted-foreground">
            Updated live
          </span>
        </CardHeader>
        <CardContent className="p-0">
          {/* Mobile & Tablet Standings Cards */}
          <div className="divide-y md:hidden">
            {leaderboard.map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelected({ entry, rank: idx + 1 })}
                className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-primary/5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-7 shrink-0 font-mono text-sm font-bold tabular-nums text-primary">
                    #{idx + 1}
                  </span>
                  <UserAvatar
                    name={entry.display_name}
                    avatarUrl={entry.avatar_url}
                    className="h-9 w-9 shrink-0 text-xs"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold">{entry.display_name}</span>
                      {entry.is_campus_verified ? <Badge variant="accent">Verified</Badge> : null}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      @{entry.username} • Lv. {entry.level} • {entry.weekly_quests_completed} quests
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 font-mono text-xs font-bold tabular-nums text-primary">
                  <span>{entry.weekly_xp} XP</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
              </button>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="visually-hidden">
                Weekly Neighbor Hero Leaderboard ranking top helpers by XP and quests completed
              </caption>
              <thead>
                <tr className="border-b bg-muted/60 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-4 py-3.5 sm:px-5">
                    Rank
                  </th>
                  <th scope="col" className="px-4 py-3.5 sm:px-5">
                    Helper
                  </th>
                  <th scope="col" className="px-4 py-3.5 sm:px-5">
                    Level
                  </th>
                  <th scope="col" className="px-4 py-3.5 sm:px-5">
                    Quests
                  </th>
                  <th scope="col" className="px-4 py-3.5 sm:px-5">
                    Stickers
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right sm:px-5">
                    Weekly XP
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {leaderboard.map((entry, idx) => (
                  <tr
                    key={entry.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => setSelected({ entry, rank: idx + 1 })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelected({ entry, rank: idx + 1 });
                      }
                    }}
                    className="group cursor-pointer transition-colors hover:bg-primary/5 focus-visible:bg-primary/5 focus-visible:outline-none"
                  >
                    <td className="whitespace-nowrap px-4 py-4 font-mono font-bold tabular-nums text-primary sm:px-5">
                      #{idx + 1}
                    </td>
                    <td className="px-4 py-4 sm:px-5">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          name={entry.display_name}
                          avatarUrl={entry.avatar_url}
                          className="h-8 w-8 shrink-0 text-xs"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="whitespace-nowrap font-semibold group-hover:text-primary">
                            {entry.display_name}
                          </span>
                          <span className="text-xs text-muted-foreground">@{entry.username}</span>
                          {entry.is_campus_verified ? <Badge variant="accent">Verified</Badge> : null}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 sm:px-5">
                      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-bold text-primary">
                        Lv. {entry.level}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-mono tabular-nums sm:px-5">
                      {entry.weekly_quests_completed}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-mono tabular-nums sm:px-5">
                      {entry.stickers_count}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right font-mono font-bold tabular-nums text-primary sm:px-5">
                      <span className="inline-flex items-center justify-end gap-1">
                        {entry.weekly_xp} XP
                        <ChevronRight
                          className="h-3.5 w-3.5 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Hero Spotlight Modal */}
      {selected && activeSpotlight ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hero-spotlight-title"
            onClick={(e) => e.stopPropagation()}
            className="sq-drawer-in max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border bg-card p-5 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b pb-4">
              <div className="flex items-center gap-3.5">
                <UserAvatar
                  name={selected.entry.display_name}
                  avatarUrl={selected.entry.avatar_url}
                  className="h-14 w-14 shrink-0 rounded-full border-2 border-primary/20 text-base"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold text-secondary-foreground">
                      #{selected.rank} Hero
                    </span>
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-bold text-primary">
                      Lv. {selected.entry.level}
                    </span>
                    {selected.entry.is_campus_verified ? (
                      <Badge variant="accent">Campus Verified</Badge>
                    ) : null}
                  </div>
                  <h2 id="hero-spotlight-title" className="mt-1 text-xl font-bold tracking-tight">
                    {selected.entry.display_name}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    @{selected.entry.username}
                    {activeSpotlight.campusName ? ` • ${activeSpotlight.campusName}` : ""} •{" "}
                    {activeSpotlight.specialty}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close hero details"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-4">
              <p className="text-sm text-foreground/90">{activeSpotlight.bio}</p>

              {/* Why Ranked Here Breakdown */}
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Why #{selected.rank} in Weekly Standings</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                  {activeSpotlight.rankReason}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg bg-card p-2.5 text-center shadow-sm">
                    <p className="text-[11px] text-muted-foreground">Weekly XP</p>
                    <p className="font-mono text-sm font-bold text-primary">
                      {selected.entry.weekly_xp} XP
                    </p>
                  </div>
                  <div className="rounded-lg bg-card p-2.5 text-center shadow-sm">
                    <p className="text-[11px] text-muted-foreground">Quests</p>
                    <p className="font-mono text-sm font-bold">
                      {selected.entry.weekly_quests_completed}
                    </p>
                  </div>
                  <div className="rounded-lg bg-card p-2.5 text-center shadow-sm">
                    <p className="text-[11px] text-muted-foreground">Stickers</p>
                    <p className="font-mono text-sm font-bold">
                      {selected.entry.stickers_count}
                    </p>
                  </div>
                  <div className="rounded-lg bg-card p-2.5 text-center shadow-sm">
                    <p className="text-[11px] text-muted-foreground">Avg Rating</p>
                    <p className="font-mono text-sm font-bold text-amber-600">
                      {activeSpotlight.avgRating.toFixed(1)} ★
                    </p>
                  </div>
                </div>
              </div>

              {/* Badges */}
              {activeSpotlight.badges.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <Award className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Earned Badges</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeSpotlight.badges.map((badge) => (
                      <Badge key={badge} variant="secondary" className="rounded-lg px-2.5 py-1">
                        {badge}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Peer Reviews */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  <span>Recent Peer Reviews ({activeSpotlight.reviews.length})</span>
                </div>

                {activeSpotlight.reviews.length === 0 ? (
                  <p className="rounded-xl border bg-muted/40 p-4 text-xs text-muted-foreground">
                    No written reviews yet this week—check back as more quests complete!
                  </p>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {activeSpotlight.reviews.map((rev) => (
                      <div key={rev.id} className="rounded-xl border bg-background p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold">{rev.reviewerName}</span>
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                              {rev.sticker}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="font-mono font-bold text-amber-500">
                              {"★".repeat(rev.rating)}
                            </span>
                            <span>{rev.createdAt}</span>
                          </div>
                        </div>
                        <p className="mt-1 text-[11px] font-medium text-primary">
                          Quest: {rev.questTitle}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
