"use client";

import * as React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import {
  QUEST_CATEGORIES,
  QUEST_CATEGORY_MAP,
  REWARD_TYPE_LABELS,
  type Quest,
  type QuestCategoryId,
  type RewardType,
} from "@sidequest/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

interface QuestBoardProps {
  initialQuests: Quest[];
}

export function QuestBoard({ initialQuests }: QuestBoardProps) {
  const [search, setSearch] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState<QuestCategoryId | "all">("all");
  const [selectedReward, setSelectedReward] = React.useState<RewardType | "all">("all");
  const [campusOnly, setCampusOnly] = React.useState(false);
  const [teamUpOnly, setTeamUpOnly] = React.useState(false);
  const [tiny15Only, setTiny15Only] = React.useState(false);

  const filteredQuests = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialQuests.filter((quest) => {
      if (selectedCategory !== "all" && quest.category !== selectedCategory) return false;
      if (selectedReward !== "all" && quest.reward_type !== selectedReward) return false;
      if (campusOnly && !quest.is_campus_only) return false;
      if (teamUpOnly && quest.max_helpers <= 1) return false;
      if (tiny15Only && quest.promised_duration_minutes > 15) return false;
      if (q) {
        const hay = `${quest.title} ${quest.description} ${quest.reward_details}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialQuests, search, selectedCategory, selectedReward, campusOnly, teamUpOnly, tiny15Only]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Open Quest Board</h2>
          <p className="text-sm text-muted-foreground">
            Filter by category, Treat Jar reward, or 15-minute micro-missions.
          </p>
        </div>
        <p
          className="font-mono text-xs font-semibold tabular-nums text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          Showing {filteredQuests.length} {filteredQuests.length === 1 ? "quest" : "quests"}
        </p>
      </div>

      <search className="rounded-2xl border bg-card p-4 shadow-soft">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="flex flex-col gap-4"
          aria-label="Filter quests"
        >
          <div className="grid gap-3 md:grid-cols-[1fr_220px]">
            <div className="relative flex flex-col gap-1.5">
              <label htmlFor="quest-search" className="visually-hidden">
                Search quests
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="quest-search"
                name="q"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search quests (e.g., Mobile Legends, Canva, charger, math)..."
                autoCorrect="off"
                spellCheck={false}
                className="pl-10"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reward-filter" className="visually-hidden">
                Reward type
              </label>
              <select
                id="reward-filter"
                name="reward_type"
                value={selectedReward}
                onChange={(e) => setSelectedReward(e.target.value as RewardType | "all")}
                className="sq-field-control rounded-xl border border-input bg-card px-3 text-sm"
              >
                <option value="all">All reward types</option>
                {(Object.keys(REWARD_TYPE_LABELS) as RewardType[]).map((type) => (
                  <option key={type} value={type}>
                    {REWARD_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="flex flex-wrap items-center gap-2">
            <legend className="visually-hidden">Quest category filters</legend>
            <Button
              size="sm"
              variant={selectedCategory === "all" ? "default" : "outline"}
              onClick={() => setSelectedCategory("all")}
              aria-pressed={selectedCategory === "all"}
              className="rounded-full"
            >
              All Categories
            </Button>
            {QUEST_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <Button
                  key={cat.id}
                  size="sm"
                  variant={active ? "default" : "outline"}
                  onClick={() => setSelectedCategory(cat.id)}
                  aria-pressed={active}
                  className="rounded-full"
                >
                  {cat.shortLabel}
                </Button>
              );
            })}
          </fieldset>

          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            <button
              type="button"
              aria-pressed={campusOnly}
              onClick={() => setCampusOnly((v) => !v)}
              className={cn(
                "inline-flex min-h-[38px] items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
                campusOnly
                  ? "border-accent-foreground/20 bg-accent text-accent-foreground"
                  : "border-border bg-muted/60 text-muted-foreground hover:bg-muted",
              )}
            >
              Campus Verified Only
            </button>
            <button
              type="button"
              aria-pressed={teamUpOnly}
              onClick={() => setTeamUpOnly((v) => !v)}
              className={cn(
                "inline-flex min-h-[38px] items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
                teamUpOnly
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border bg-muted/60 text-muted-foreground hover:bg-muted",
              )}
            >
              Team-Up Quests
            </button>
            <button
              type="button"
              aria-pressed={tiny15Only}
              onClick={() => setTiny15Only((v) => !v)}
              className={cn(
                "inline-flex min-h-[38px] items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
                tiny15Only
                  ? "border-amber-600/20 bg-secondary text-secondary-foreground"
                  : "border-border bg-muted/60 text-muted-foreground hover:bg-muted",
              )}
            >
              Tiny 15-Min Jobs
            </button>
          </div>
        </form>
      </search>

      {filteredQuests.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-base font-semibold">No quests match those filters yet.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try clearing a filter or post the first quest in this category!
          </p>
          <div className="mt-4">
            <Link href="/quests/new">
              <Button>Post a New Quest</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="sq-stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredQuests.map((quest, idx) => {
            const cat = QUEST_CATEGORY_MAP[quest.category];
            const rewardLabel =
              quest.reward_type === "credits"
                ? `${quest.reward_credits} Credits`
                : REWARD_TYPE_LABELS[quest.reward_type];
            const cardNum = String(idx + 1).padStart(2, "0");

            return (
              <Card
                key={quest.id}
                className="sq-lift group/card relative flex flex-col justify-between overflow-hidden bg-card px-6 pb-5 pt-5 text-center"
              >
                {/* Top-right curved violet corner sweep */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 120"
                  className="pointer-events-none absolute right-0 top-0 h-28 w-28 text-primary"
                >
                  <defs>
                    <linearGradient id={`sq-corner-${idx}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#4214D1" />
                      <stop offset="100%" stopColor="#6D4AFF" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 0 H120 V120 C112 52 68 8 0 0 Z"
                    fill={`url(#sq-corner-${idx})`}
                  />
                </svg>

                {/* Top row: Category on left, Index number in curved corner */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {cat.shortLabel}
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums text-primary-foreground">
                    {cardNum}
                  </span>
                </div>

                {/* Centered Avatar + Title + Description */}
                <div className="relative z-10 my-5 flex flex-col items-center gap-2.5">
                  <UserAvatar
                    name={quest.poster?.display_name}
                    avatarUrl={quest.poster?.avatar_url}
                    className="h-14 w-14 rounded-full border-2 border-primary/20 text-sm shadow-sm transition-transform duration-300 group-hover/card:scale-110"
                  />
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {quest.poster?.display_name ?? "Hero"}
                    {quest.is_campus_only ? " • Campus" : ""} • {quest.promised_duration_minutes}m
                  </span>
                  <h3 className="line-clamp-2 text-base font-bold leading-snug text-foreground">
                    <Link href={`/quests/${quest.id}`} className="hover:text-primary">
                      {quest.title}
                    </Link>
                  </h3>
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {quest.description}
                  </p>
                </div>

                {/* Bottom centered pill CTA */}
                <div className="relative z-10 mt-2 flex justify-center">
                  <Link
                    href={`/quests/${quest.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4214D1] to-[#6D4AFF] px-6 py-2.5 font-mono text-xs font-bold tabular-nums text-white shadow-sm transition-all duration-200 group-hover/card:px-7 group-hover/card:shadow-glow"
                  >
                    <span>{rewardLabel}</span>
                    <span
                      aria-hidden="true"
                      className="transition-transform duration-300 group-hover/card:translate-x-1"
                    >
                      →
                    </span>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
