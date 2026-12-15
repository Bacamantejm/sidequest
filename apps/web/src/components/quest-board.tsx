"use client";

import * as React from "react";
import Link from "next/link";
import { Clock, GraduationCap, Users } from "lucide-react";
import {
  QUEST_CATEGORIES,
  QUEST_CATEGORY_MAP,
  QUEST_STATUS_LABELS,
  REWARD_TYPE_LABELS,
  type Quest,
  type QuestCategoryId,
  type RewardType,
} from "@sidequest/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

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
      <search className="rounded-2xl border bg-card p-5 shadow-sm">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="flex flex-col gap-4"
          aria-label="Filter quests"
        >
          <div className="grid gap-3 md:grid-cols-[1fr_220px]">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="quest-search" className="text-sm font-semibold">
                Search quests
              </label>
              <Input
                id="quest-search"
                name="q"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Try 'Mobile Legends', 'Canva', 'charger', or 'math'..."
                autoCorrect="off"
                spellCheck={false}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reward-filter" className="text-sm font-semibold">
                Reward type
              </label>
              <select
                id="reward-filter"
                name="reward_type"
                value={selectedReward}
                onChange={(e) => setSelectedReward(e.target.value as RewardType | "all")}
                className="sq-field-control rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="all">All rewards</option>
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
                >
                  <span aria-hidden="true">{cat.emoji}</span>
                  <span>{cat.shortLabel}</span>
                </Button>
              );
            })}
          </fieldset>

          <div className="flex flex-wrap items-center gap-4 border-t pt-3">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={campusOnly}
                onChange={(e) => setCampusOnly(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>🎓 Campus Verified Only</span>
            </label>
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={teamUpOnly}
                onChange={(e) => setTeamUpOnly(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>🤝 Team-Up Quests (2+ helpers)</span>
            </label>
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={tiny15Only}
                onChange={(e) => setTiny15Only(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>⚡ Tiny 15-Min Jobs</span>
            </label>
          </div>
        </form>
      </search>

      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground" role="status" aria-live="polite">
          Showing {filteredQuests.length} {filteredQuests.length === 1 ? "quest" : "quests"}
        </p>
      </div>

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
        <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4">
          {filteredQuests.map((quest) => {
            const cat = QUEST_CATEGORY_MAP[quest.category];
            return (
              <Card key={quest.id} className="flex flex-col justify-between transition hover:shadow-md">
                <div>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge>
                        <span aria-hidden="true">{cat.emoji}</span>
                        <span>{cat.shortLabel}</span>
                      </Badge>
                      <Badge variant={quest.status === "open" ? "accent" : "outline"}>
                        {QUEST_STATUS_LABELS[quest.status]}
                      </Badge>
                    </div>
                    <CardTitle className="mt-2 text-base leading-snug">
                      <Link href={`/quests/${quest.id}`} className="hover:text-primary">
                        {quest.title}
                      </Link>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <p className="quest-snippet text-sm text-muted-foreground">{quest.description}</p>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <Badge variant="secondary">
                        {quest.reward_type === "credits"
                          ? `🍯 ${quest.reward_credits} Credits`
                          : REWARD_TYPE_LABELS[quest.reward_type]}
                      </Badge>
                      <Badge variant="outline">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{quest.promised_duration_minutes}m</span>
                      </Badge>
                      {quest.max_helpers > 1 ? (
                        <Badge variant="outline">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Team of {quest.max_helpers}</span>
                        </Badge>
                      ) : null}
                      {quest.is_campus_only ? (
                        <Badge variant="accent">
                          <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Campus Only</span>
                        </Badge>
                      ) : null}
                    </div>
                  </CardContent>
                </div>

                <div className="flex items-center justify-between border-t px-5 py-3 text-xs text-muted-foreground">
                  <span>
                    by <strong>{quest.poster?.display_name ?? "Hero"}</strong>{" "}
                    {quest.poster?.is_campus_verified ? "🎓" : ""}
                  </span>
                  <Link
                    href={`/quests/${quest.id}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    View Quest →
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
