"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  Clock,
  GraduationCap,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  QUEST_CATEGORIES,
  QUEST_CATEGORY_MAP,
  REWARD_TYPE_LABELS,
  type Quest,
  type QuestCategoryId,
  type RewardType,
} from "@sidequest/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CustomSelect } from "@/components/ui/custom-select";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

interface QuestBoardProps {
  initialQuests: Quest[];
  isAdmin?: boolean;
}

export function QuestBoard({ initialQuests, isAdmin = false }: QuestBoardProps) {
  const [search, setSearch] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState<QuestCategoryId | "all">("all");
  const [selectedReward, setSelectedReward] = React.useState<RewardType | "all">("all");
  const [campusOnly, setCampusOnly] = React.useState(false);
  const [teamUpOnly, setTeamUpOnly] = React.useState(false);
  const [tiny15Only, setTiny15Only] = React.useState(false);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [launchedQuestId, setLaunchedQuestId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const launched = params.get("launched");
    if (launched) {
      setLaunchedQuestId(launched);
      const url = new URL(window.location.href);
      url.searchParams.delete("launched");
      window.history.replaceState({}, "", url.pathname + url.search);
    }
  }, []);

  const activeExtraFilterCount =
    (selectedReward !== "all" ? 1 : 0) +
    (campusOnly ? 1 : 0) +
    (teamUpOnly ? 1 : 0) +
    (tiny15Only ? 1 : 0);

  const hasAnyFilter =
    search.trim().length > 0 || selectedCategory !== "all" || activeExtraFilterCount > 0;

  const clearAllFilters = () => {
    setSearch("");
    setSelectedCategory("all");
    setSelectedReward("all");
    setCampusOnly(false);
    setTeamUpOnly(false);
    setTiny15Only(false);
  };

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
    <div className="flex flex-col gap-5">
      {launchedQuestId ? (
        <div
          role="status"
          aria-live="polite"
          className="sq-drawer-in flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>SideQuest launched! Your quest is live on the board below.</span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/quests/${launchedQuestId}`}
              className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              View Quest →
            </Link>
            <button
              type="button"
              onClick={() => setLaunchedQuestId(null)}
              aria-label="Dismiss launch notice"
              className="rounded-lg p-1 text-success hover:bg-emerald-500/15"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Open Quest Board</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Filter by category, Treat Jar reward, or 15-minute micro-missions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <p
            className="font-mono text-xs font-semibold tabular-nums text-muted-foreground"
            role="status"
            aria-live="polite"
          >
            Showing {filteredQuests.length} {filteredQuests.length === 1 ? "quest" : "quests"}
          </p>
        </div>
      </div>

      {/* Responsive layout: collapsible sticky left filter sidebar on desktop, compact top bar on mobile/tablet */}
      <div
        className={cn(
          "flex flex-col gap-5 lg:grid lg:items-start lg:gap-6",
          sidebarOpen
            ? "lg:grid-cols-[260px_minmax(0,1fr)]"
            : "lg:grid-cols-[56px_minmax(0,1fr)]",
        )}
      >
        {/* Desktop Sticky Collapsible Sidebar (Expanded or Slim Icon Rail) */}
        {sidebarOpen ? (
          <aside
            id="desktop-quest-filters"
            aria-label="Quest filters"
            className="sq-drawer-in hidden rounded-2xl border bg-card p-4 shadow-soft lg:sticky lg:top-20 lg:flex lg:flex-col lg:gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Filters
              </span>
              <div className="flex items-center gap-1">
                {hasAnyFilter ? (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    Reset
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Collapse filters sidebar"
                  title="Collapse filters"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

          <div className="relative">
            <label htmlFor="quest-search-desktop" className="visually-hidden">
              Search quests
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="quest-search-desktop"
              name="q"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quests..."
              autoCorrect="off"
              spellCheck={false}
              className="h-9 rounded-lg pl-9 pr-3 text-xs"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Category
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                aria-pressed={selectedCategory === "all"}
                className={cn(
                  "col-span-2 inline-flex h-8 items-center justify-center rounded-lg border px-2.5 text-xs font-semibold transition-colors",
                  selectedCategory === "all"
                    ? "sq-chip-active border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-input bg-background text-foreground hover:border-primary/40 hover:bg-muted",
                )}
              >
                All Categories
              </button>
              {QUEST_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex h-8 items-center justify-center truncate rounded-lg border px-2 text-xs font-semibold transition-colors",
                      active
                        ? "sq-chip-active border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-input bg-background text-foreground hover:border-primary/40 hover:bg-muted",
                    )}
                  >
                    {cat.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t pt-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Reward Type
            </span>
            <CustomSelect
              id="reward-filter-desktop"
              variant="field"
              ariaLabel="Reward type"
              className="w-full sm:w-full"
              value={selectedReward}
              onChange={(val) => setSelectedReward(val as RewardType | "all")}
              options={[
                { value: "all", label: "All reward types" },
                ...(Object.keys(REWARD_TYPE_LABELS) as RewardType[]).map((type) => ({
                  value: type,
                  label: REWARD_TYPE_LABELS[type],
                })),
              ]}
            />
          </div>

          <div className="flex flex-col gap-2 border-t pt-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Quick Toggles
            </span>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                aria-pressed={campusOnly}
                onClick={() => setCampusOnly((v) => !v)}
                className={cn(
                  "flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-semibold transition-colors",
                  campusOnly
                    ? "border-accent-foreground/20 bg-accent text-accent-foreground"
                    : "border-border bg-muted/40 text-foreground/80 hover:bg-muted",
                )}
              >
                <span>Campus Verified</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors",
                    campusOnly ? "justify-end bg-emerald-600" : "justify-start bg-border",
                  )}
                >
                  <span className="h-3 w-3 rounded-full bg-white shadow-sm" />
                </span>
              </button>
              <button
                type="button"
                aria-pressed={teamUpOnly}
                onClick={() => setTeamUpOnly((v) => !v)}
                className={cn(
                  "flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-semibold transition-colors",
                  teamUpOnly
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-muted/40 text-foreground/80 hover:bg-muted",
                )}
              >
                <span>Team-Up Quests</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors",
                    teamUpOnly ? "justify-end bg-primary" : "justify-start bg-border",
                  )}
                >
                  <span className="h-3 w-3 rounded-full bg-white shadow-sm" />
                </span>
              </button>
              <button
                type="button"
                aria-pressed={tiny15Only}
                onClick={() => setTiny15Only((v) => !v)}
                className={cn(
                  "flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-semibold transition-colors",
                  tiny15Only
                    ? "border-amber-600/20 bg-secondary text-secondary-foreground"
                    : "border-border bg-muted/40 text-foreground/80 hover:bg-muted",
                )}
              >
                <span>Tiny 15-Min Jobs</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors",
                    tiny15Only ? "justify-end bg-amber-500" : "justify-start bg-border",
                  )}
                >
                  <span className="h-3 w-3 rounded-full bg-white shadow-sm" />
                </span>
              </button>
            </div>
          </div>
        </aside>
        ) : (
          <aside
            id="desktop-quest-filters"
            aria-label="Collapsed quest filters"
            className="hidden flex-col items-center gap-2 rounded-2xl border bg-card p-2 shadow-soft lg:sticky lg:top-20 lg:flex"
          >
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-expanded={false}
              aria-label="Expand filters sidebar"
              title="Expand filters"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-primary transition-colors hover:bg-primary/10"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSidebarOpen(true);
                window.setTimeout(() => document.getElementById("quest-search-desktop")?.focus(), 40);
              }}
              aria-label="Search quests"
              title="Search quests"
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors",
                search.trim().length > 0
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="h-px w-6 bg-border" aria-hidden="true" />

            <button
              type="button"
              aria-pressed={campusOnly}
              onClick={() => setCampusOnly((v) => !v)}
              aria-label="Toggle Campus Verified"
              title="Campus Verified"
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors",
                campusOnly
                  ? "sq-chip-active border-accent-foreground/20 bg-accent text-accent-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-pressed={teamUpOnly}
              onClick={() => setTeamUpOnly((v) => !v)}
              aria-label="Toggle Team-Up Quests"
              title="Team-Up Quests"
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors",
                teamUpOnly
                  ? "sq-chip-active border-primary/30 bg-primary/10 text-primary"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-pressed={tiny15Only}
              onClick={() => setTiny15Only((v) => !v)}
              aria-label="Toggle Tiny 15-Min Jobs"
              title="Tiny 15-Min Jobs"
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors",
                tiny15Only
                  ? "sq-chip-active border-amber-600/20 bg-secondary text-secondary-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
            </button>

            {hasAnyFilter ? (
              <>
                <span className="h-px w-6 bg-border" aria-hidden="true" />
                <button
                  type="button"
                  onClick={clearAllFilters}
                  aria-label="Reset all filters"
                  title="Reset filters"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-destructive transition-colors hover:bg-destructive/10"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : null}
          </aside>
        )}

        {/* Main Column: Mobile Top Filters + Quest Cards Grid */}
        <div className="flex min-w-0 flex-col gap-5">
          <search className="rounded-2xl border bg-card p-2.5 shadow-soft sm:p-3 lg:hidden">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="flex flex-col gap-2"
          aria-label="Filter quests"
        >
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="quest-search" className="visually-hidden">
                Search quests
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="quest-search"
                name="q"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search quests (MLBB, Canva, math)..."
                autoCorrect="off"
                spellCheck={false}
                className="h-10 rounded-xl pl-9 pr-3 text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              aria-controls="quest-extra-filters"
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors sm:px-3.5 sm:text-sm",
                filtersOpen || activeExtraFilterCount > 0
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-input bg-background text-foreground hover:bg-muted/70",
              )}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Filters</span>
              {activeExtraFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 font-mono text-[11px] font-bold text-primary-foreground">
                  {activeExtraFilterCount}
                </span>
              )}
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200",
                  filtersOpen && "rotate-180",
                )}
                aria-hidden="true"
              />
            </button>
          </div>

          <fieldset className="no-scrollbar -mx-2.5 flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto px-2.5 py-0.5">
            <legend className="visually-hidden">Quest category filters</legend>
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              aria-pressed={selectedCategory === "all"}
              className={cn(
                "inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors",
                selectedCategory === "all"
                  ? "sq-chip-active border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-input bg-background text-foreground hover:border-primary/40 hover:bg-muted",
              )}
            >
              All
            </button>
            {QUEST_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors",
                    active
                      ? "sq-chip-active border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-input bg-background text-foreground hover:border-primary/40 hover:bg-muted",
                  )}
                >
                  {cat.shortLabel}
                </button>
              );
            })}
          </fieldset>

          {filtersOpen && (
            <div
              id="quest-extra-filters"
              className="sq-drawer-in flex flex-col gap-2 border-t pt-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <CustomSelect
                  id="reward-filter"
                  variant="pill"
                  ariaLabel="Reward type"
                  value={selectedReward}
                  onChange={(val) => setSelectedReward(val as RewardType | "all")}
                  options={[
                    { value: "all", label: "All reward types" },
                    ...(Object.keys(REWARD_TYPE_LABELS) as RewardType[]).map((type) => ({
                      value: type,
                      label: REWARD_TYPE_LABELS[type],
                    })),
                  ]}
                />

                <button
                  type="button"
                  aria-pressed={campusOnly}
                  onClick={() => setCampusOnly((v) => !v)}
                  className={cn(
                    "inline-flex h-9 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors",
                    campusOnly
                      ? "sq-chip-active border-accent-foreground/20 bg-accent text-accent-foreground"
                      : "border-border bg-muted/50 text-muted-foreground hover:bg-muted",
                  )}
                >
                  Campus Verified
                </button>
                <button
                  type="button"
                  aria-pressed={teamUpOnly}
                  onClick={() => setTeamUpOnly((v) => !v)}
                  className={cn(
                    "inline-flex h-9 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors",
                    teamUpOnly
                      ? "sq-chip-active border-primary/30 bg-primary/10 text-primary"
                      : "border-border bg-muted/50 text-muted-foreground hover:bg-muted",
                  )}
                >
                  Team-Up
                </button>
                <button
                  type="button"
                  aria-pressed={tiny15Only}
                  onClick={() => setTiny15Only((v) => !v)}
                  className={cn(
                    "inline-flex h-9 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors",
                    tiny15Only
                      ? "sq-chip-active border-amber-600/20 bg-secondary text-secondary-foreground"
                      : "border-border bg-muted/50 text-muted-foreground hover:bg-muted",
                  )}
                >
                  Tiny 15-Min
                </button>
              </div>

              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex h-9 items-center gap-1 self-start rounded-full px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:self-auto"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear filters
                </button>
              )}
            </div>
          )}
        </form>
      </search>

      {filteredQuests.length === 0 ? (
        <Card className="p-6 text-center sm:p-8">
          <p className="text-base font-semibold">No quests match those filters yet.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try clearing a filter or post the first quest in this category!
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {hasAnyFilter && (
              <Button variant="outline" onClick={clearAllFilters}>
                Clear Filters
              </Button>
            )}
            {isAdmin ? (
              <Link href="/admin">
                <Button>Open Admin Console</Button>
              </Link>
            ) : (
              <Link href="/quests/new">
                <Button>Post a New Quest</Button>
              </Link>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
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
                style={{ "--sq-index": idx } as React.CSSProperties}
                className="sq-reveal sq-lift group/card relative flex flex-col justify-between overflow-hidden bg-card p-4 text-center sm:px-6 sm:pb-5 sm:pt-5"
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

                {/* Bottom centered modern CTA */}
                <div className="relative z-10 mt-2 flex justify-center">
                  <Link
                    href={`/quests/${quest.id}`}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 font-mono text-xs font-bold tabular-nums text-primary-foreground shadow-sm transition-[background-color,box-shadow,transform] duration-150 hover:bg-primary/90 group-hover/card:shadow-glow sm:w-auto"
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
      </div>
    </div>
  );
}
