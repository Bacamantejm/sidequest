"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import {
  ECONOMY_CONFIG,
  LEDGER_TYPE_LABELS,
  type CreditLedgerEntryType,
} from "@sidequest/shared";
import type { WalletSnapshot } from "@/lib/demo-wallet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CustomSelect } from "@/components/ui/custom-select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type LedgerFilter = "all" | "earned" | "spent" | "escrow";
type SortField = "date" | "activity" | "type" | "amount" | "balance";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 8;

const ESCROW_TYPES = new Set<CreditLedgerEntryType>([
  "escrow_hold",
  "escrow_payout",
  "escrow_refund",
  "platform_fee",
]);

export function WalletClient({ initialSnapshot }: { initialSnapshot: WalletSnapshot }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = React.useState<WalletSnapshot>(initialSnapshot);
  const [filter, setFilter] = React.useState<LedgerFilter>("all");
  const [typeFilter, setTypeFilter] = React.useState<CreditLedgerEntryType | "all">("all");
  const [ledgerSearch, setLedgerSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortField>("date");
  const [sortDir, setSortDir] = React.useState<SortDir>("desc");
  const [page, setPage] = React.useState(1);
  const [tipUsername, setTipUsername] = React.useState("");
  const [tipAmount, setTipAmount] = React.useState("10");
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ text: string; isError: boolean } | null>(null);

  const runAction = async (payload: Record<string, unknown>, successMsg: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        snapshot?: WalletSnapshot;
        awarded?: number;
      };
      if (!res.ok || !data.snapshot) {
        setNotice({ text: data.error || "Action failed.", isError: true });
        return;
      }
      setSnapshot(data.snapshot);
      window.dispatchEvent(
        new CustomEvent("sq:wallet-updated", {
          detail: {
            balance: data.snapshot.balance,
            equippedFrame: data.snapshot.equippedFrame,
          },
        }),
      );
      setNotice({
        text: data.awarded ? `${successMsg} (+${data.awarded} Credits)` : successMsg,
        isError: false,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const availableTypes = React.useMemo(() => {
    const seen = new Set<CreditLedgerEntryType>();
    for (const entry of snapshot.ledger) seen.add(entry.entry_type);
    return Array.from(seen);
  }, [snapshot.ledger]);

  const filteredAndSortedLedger = React.useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    const filtered = snapshot.ledger.filter((entry) => {
      if (filter === "earned" && entry.amount <= 0) return false;
      if (filter === "spent" && entry.amount >= 0) return false;
      if (filter === "escrow" && !ESCROW_TYPES.has(entry.entry_type)) return false;
      if (typeFilter !== "all" && entry.entry_type !== typeFilter) return false;
      if (q) {
        const typeLabel = LEDGER_TYPE_LABELS[entry.entry_type] ?? "";
        const hay = `${entry.description} ${typeLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "activity":
          return a.description.localeCompare(b.description) * dir;
        case "type":
          return (
            (LEDGER_TYPE_LABELS[a.entry_type] ?? "").localeCompare(
              LEDGER_TYPE_LABELS[b.entry_type] ?? "",
            ) * dir
          );
        case "amount":
          return (a.amount - b.amount) * dir;
        case "balance":
          return (a.balance_after - b.balance_after) * dir;
        case "date":
        default: {
          const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          return diff * dir;
        }
      }
    });
  }, [snapshot.ledger, filter, typeFilter, ledgerSearch, sortBy, sortDir]);

  React.useEffect(() => {
    setPage(1);
  }, [filter, typeFilter, ledgerSearch, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedLedger.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedLedger = filteredAndSortedLedger.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const toggleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir(field === "date" || field === "amount" || field === "balance" ? "desc" : "asc");
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-45" aria-hidden="true" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
    );
  };

  const weeklyPct = Math.min(
    100,
    Math.round((snapshot.weeklyUsed / snapshot.weeklyCap) * 100),
  );
  const streakDay = snapshot.streakCount === 0 ? 0 : ((snapshot.streakCount - 1) % 7) + 1;

  return (
    <div className="flex flex-col gap-6">
      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className={
            notice.isError
              ? "rounded-[10px] border border-destructive/30 bg-destructive/10 p-3.5 text-sm font-medium text-destructive"
              : "rounded-[10px] border border-accent-foreground/20 bg-accent p-3.5 text-sm font-medium text-accent-foreground"
          }
        >
          {notice.text}
        </div>
      ) : null}

      {/* Balance Summary */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="p-3.5 sm:p-5">
          <p className="text-xs font-semibold text-muted-foreground">Available Balance</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-primary sm:text-3xl">
            {snapshot.balance}
          </p>
          <p className="mt-1 hidden text-[11px] text-muted-foreground sm:block">Ready to spend</p>
        </Card>
        <Card className="p-3.5 sm:p-5">
          <p className="text-xs font-semibold text-muted-foreground">On Hold</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600 sm:text-3xl">
            {snapshot.inEscrow}
          </p>
          <p className="mt-1 hidden text-[11px] text-muted-foreground sm:block">
            Reserved for open quests
          </p>
        </Card>
        <Card className="p-3.5 sm:p-5">
          <p className="text-xs font-semibold text-muted-foreground">Lifetime Earned</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-success sm:text-3xl">
            +{snapshot.lifetimeEarned}
          </p>
          <p className="mt-1 hidden text-[11px] text-muted-foreground sm:block">All-time rewards</p>
        </Card>
        <Card className="p-3.5 sm:p-5">
          <p className="text-xs font-semibold text-muted-foreground">Lifetime Spent</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
            {snapshot.lifetimeSpent}
          </p>
          <p className="mt-1 hidden text-[11px] text-muted-foreground sm:block">
            Bounties, tips &amp; boosts
          </p>
        </Card>
      </div>

      {/* Daily Check-In + Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="border-b pb-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Daily Check-In</CardTitle>
                <CardDescription>
                  +{ECONOMY_CONFIG.DAILY_CHECKIN_BONUS} Credits daily • +
                  {ECONOMY_CONFIG.STREAK_7_BONUS} bonus on Day 7
                </CardDescription>
              </div>
              <Badge variant="secondary" className="font-mono tabular-nums">
                Streak: {snapshot.streakCount}d
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 pt-5">
            <div className="grid grid-cols-7 gap-1 text-center sm:gap-2">
              {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                const done = day <= streakDay;
                return (
                  <div
                    key={day}
                    className={cn(
                      "rounded-[10px] border px-0.5 py-2 font-mono text-[10px] font-bold tabular-nums sm:py-2.5 sm:text-xs",
                      done
                        ? "border-primary/30 bg-primary text-primary-foreground"
                        : "bg-muted/60 text-muted-foreground",
                    )}
                  >
                    <div>D{day}</div>
                    <div className="mt-0.5 text-[9px] font-medium sm:text-[10px]">
                      {day === 7 ? "+12" : "+2"}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between font-mono text-xs font-semibold tabular-nums">
                <span>Weekly Bonus Limit</span>
                <span>
                  {snapshot.weeklyUsed} / {snapshot.weeklyCap}
                </span>
              </div>
              <progress
                value={weeklyPct}
                max={100}
                aria-label="Weekly system reward cap"
                className="h-2.5 w-full overflow-hidden rounded-full accent-[hsl(var(--primary))]"
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                disabled={busy || snapshot.checkedInToday}
                onClick={() => runAction({ action: "checkin" }, "Daily check-in claimed!")}
                className="w-full sm:w-auto"
              >
                {snapshot.checkedInToday
                  ? "Checked In Today"
                  : `Claim +${ECONOMY_CONFIG.DAILY_CHECKIN_BONUS} Credits`}
              </Button>
              {snapshot.canClaimProfileBonus ? (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    runAction({ action: "complete_profile" }, "Profile completion bonus claimed!")
                  }
                >
                  Claim Profile Bonus (+{ECONOMY_CONFIG.PROFILE_COMPLETE_BONUS})
                </Button>
              ) : null}
              {snapshot.canClaimRefill ? (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    runAction({ action: "refill" }, "Community Jar refill claimed!")
                  }
                >
                  Community Refill (+{ECONOMY_CONFIG.COMMUNITY_REFILL_AMOUNT})
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Tip a Helper & Treat Shop */}
        <Card className="lg:col-span-6">
          <CardHeader className="border-b pb-4">
            <CardTitle>Tip &amp; Treat Shop</CardTitle>
            <CardDescription className="hidden sm:block">
              Send tips to helpers or grab quick quest perks.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 pt-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(
                  { action: "tip", recipient: tipUsername, amount: Number(tipAmount) },
                  `Sent ${tipAmount} Credits tip to @${tipUsername.replace(/^@/, "")}!`,
                );
              }}
              className="flex flex-col gap-2"
            >
              <label htmlFor="tip-user" className="text-xs font-semibold text-muted-foreground">
                Tip a Helper (5–50 Credits)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="tip-user"
                  placeholder="@username (e.g., kai_roamer)"
                  value={tipUsername}
                  onChange={(e) => setTipUsername(e.target.value)}
                  className="min-w-0 flex-1"
                  required
                />
                <div className="flex gap-2">
                  <Input
                    aria-label="Tip amount"
                    type="number"
                    min={ECONOMY_CONFIG.MIN_TIP}
                    max={ECONOMY_CONFIG.MAX_TIP}
                    value={tipAmount}
                    onChange={(e) => setTipAmount(e.target.value)}
                    className="w-24 shrink-0 font-mono"
                    required
                  />
                  <Button type="submit" disabled={busy} className="flex-1 sm:flex-none">
                    Send Tip
                  </Button>
                </div>
              </div>
            </form>

            <div className="grid grid-cols-1 gap-2.5 border-t pt-4 sm:grid-cols-3">
              <button
                type="button"
                disabled={busy || snapshot.balance < ECONOMY_CONFIG.STREAK_FREEZE_COST}
                onClick={() =>
                  runAction({ action: "spend", item: "streak_freeze" }, "Purchased Streak Freeze!")
                }
                className="flex flex-col items-start gap-1 rounded-[10px] border bg-muted/40 p-3 text-left transition hover:border-primary/40 hover:bg-muted disabled:opacity-50"
              >
                <span className="text-xs font-bold">Streak Freeze</span>
                <span className="font-mono text-xs font-semibold text-primary">
                  {ECONOMY_CONFIG.STREAK_FREEZE_COST} Credits
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Owned: {snapshot.streakFreezes}/2
                </span>
              </button>

              <button
                type="button"
                disabled={busy || snapshot.balance < ECONOMY_CONFIG.BOOST_24H_COST}
                onClick={() =>
                  runAction({ action: "spend", item: "boost_24h" }, "Purchased 24h Quest Boost!")
                }
                className="flex flex-col items-start gap-1 rounded-[10px] border bg-muted/40 p-3 text-left transition hover:border-primary/40 hover:bg-muted disabled:opacity-50"
              >
                <span className="text-xs font-bold">Quest Boost 24h</span>
                <span className="font-mono text-xs font-semibold text-primary">
                  {ECONOMY_CONFIG.BOOST_24H_COST} Credits
                </span>
                <span className="text-[11px] text-muted-foreground">Pin to top of board</span>
              </button>

              <button
                type="button"
                disabled={busy || snapshot.balance < ECONOMY_CONFIG.SPOTLIGHT_48H_COST}
                onClick={() =>
                  runAction(
                    { action: "spend", item: "spotlight_48h" },
                    "Purchased 48h Spotlight Pass!",
                  )
                }
                className="flex flex-col items-start gap-1 rounded-[10px] border bg-muted/40 p-3 text-left transition hover:border-primary/40 hover:bg-muted disabled:opacity-50"
              >
                <span className="text-xs font-bold">Spotlight 48h</span>
                <span className="font-mono text-xs font-semibold text-primary">
                  {ECONOMY_CONFIG.SPOTLIGHT_48H_COST} Credits
                </span>
                <span className="text-[11px] text-muted-foreground">Featured hero slot</span>
              </button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Transaction History */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col gap-3 border-b">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <CardTitle>Activity History</CardTitle>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(["all", "earned", "spent", "escrow"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  aria-pressed={filter === tab}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold capitalize transition-colors",
                    filter === tab
                      ? "sq-chip-active border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-input bg-background text-foreground hover:border-primary/40 hover:bg-muted",
                  )}
                >
                  {tab === "escrow" ? "On Hold" : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search activity or type..."
                aria-label="Search transaction history"
                className="h-9 rounded-full pl-8 pr-3 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CustomSelect
                id="ledger-type-filter"
                variant="pill"
                ariaLabel="Filter by transaction type"
                value={typeFilter}
                onChange={(val) => setTypeFilter(val as CreditLedgerEntryType | "all")}
                options={[
                  { value: "all", label: "All activity types" },
                  ...availableTypes.map((type) => ({
                    value: type,
                    label: LEDGER_TYPE_LABELS[type] ?? type,
                  })),
                ]}
              />
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {filteredAndSortedLedger.length}{" "}
                {filteredAndSortedLedger.length === 1 ? "entry" : "entries"}
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {paginatedLedger.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No transactions match this filter yet.
            </p>
          ) : (
            <>
              {/* Mobile Transaction Cards */}
              <div className="divide-y md:hidden">
                {paginatedLedger.map((entry) => {
                  const d = new Date(entry.created_at);
                  return (
                    <div key={entry.id} className="flex flex-col gap-1.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground">{entry.description}</p>
                        <span
                          className={cn(
                            "shrink-0 font-mono text-sm font-bold tabular-nums",
                            entry.amount >= 0 ? "text-success" : "text-destructive",
                          )}
                        >
                          {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <Badge variant="outline" className="text-[10px]">
                          {LEDGER_TYPE_LABELS[entry.entry_type]}
                        </Badge>
                        <span className="font-mono">
                          {d.toLocaleDateString()} • Bal: {entry.balance_after}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3 sm:px-5">
                        <button
                          type="button"
                          onClick={() => toggleSort("activity")}
                          className="inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-foreground"
                        >
                          <span>Activity</span>
                          {renderSortIcon("activity")}
                        </button>
                      </th>
                      <th className="px-4 py-3 sm:px-5">
                        <button
                          type="button"
                          onClick={() => toggleSort("type")}
                          className="inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-foreground"
                        >
                          <span>Type</span>
                          {renderSortIcon("type")}
                        </button>
                      </th>
                      <th className="px-4 py-3 sm:px-5">
                        <button
                          type="button"
                          onClick={() => toggleSort("date")}
                          className="inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-foreground"
                        >
                          <span>Date</span>
                          {renderSortIcon("date")}
                        </button>
                      </th>
                      <th className="px-4 py-3 text-right sm:px-5">
                        <button
                          type="button"
                          onClick={() => toggleSort("amount")}
                          className="inline-flex items-center justify-end gap-1.5 uppercase tracking-wide hover:text-foreground"
                        >
                          <span>Amount</span>
                          {renderSortIcon("amount")}
                        </button>
                      </th>
                      <th className="px-4 py-3 text-right sm:px-5">
                        <button
                          type="button"
                          onClick={() => toggleSort("balance")}
                          className="inline-flex items-center justify-end gap-1.5 uppercase tracking-wide hover:text-foreground"
                        >
                          <span>Balance</span>
                          {renderSortIcon("balance")}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {paginatedLedger.map((entry) => {
                      const d = new Date(entry.created_at);
                      return (
                        <tr key={entry.id} className="transition-colors hover:bg-muted/40">
                          <td className="px-4 py-3.5 font-medium sm:px-5">{entry.description}</td>
                          <td className="px-4 py-3.5 sm:px-5">
                            <Badge variant="outline" className="whitespace-nowrap text-[11px]">
                              {LEDGER_TYPE_LABELS[entry.entry_type]}
                            </Badge>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-muted-foreground sm:px-5">
                            {d.toLocaleDateString()}{" "}
                            <span className="opacity-70">
                              {d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </td>
                          <td
                            className={cn(
                              "px-4 py-3.5 text-right font-mono font-bold tabular-nums sm:px-5",
                              entry.amount >= 0 ? "text-success" : "text-destructive",
                            )}
                          >
                            {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-muted-foreground sm:px-5">
                            {entry.balance_after}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/20 px-4 py-3 sm:px-5">
                  <span className="font-mono text-xs text-muted-foreground">
                    Showing {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filteredAndSortedLedger.length)} of{" "}
                    {filteredAndSortedLedger.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-xl border bg-background px-2.5 text-xs font-semibold transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-45"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Prev
                    </button>
                    <span className="px-2 font-mono text-xs font-semibold">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-xl border bg-background px-2.5 text-xs font-semibold transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-45"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
