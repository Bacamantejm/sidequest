"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { LEDGER_TYPE_LABELS, type CreditLedgerEntryType } from "@sidequest/shared";
import type { PlatformLedgerEntry } from "@/lib/demo-wallet";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CustomSelect } from "@/components/ui/custom-select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type LedgerFilter = "all" | "earned" | "spent" | "escrow";
type SortField = "date" | "user" | "activity" | "type" | "amount" | "balance";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 10;

const ESCROW_TYPES = new Set<CreditLedgerEntryType>([
  "escrow_hold",
  "escrow_payout",
  "escrow_refund",
  "platform_fee",
]);

export function AdminTransactionsClient({ entries }: { entries: PlatformLedgerEntry[] }) {
  const [filter, setFilter] = React.useState<LedgerFilter>("all");
  const [typeFilter, setTypeFilter] = React.useState<CreditLedgerEntryType | "all">("all");
  const [search, setSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortField>("date");
  const [sortDir, setSortDir] = React.useState<SortDir>("desc");
  const [page, setPage] = React.useState(1);

  const availableTypes = React.useMemo(() => {
    const seen = new Set<CreditLedgerEntryType>();
    for (const e of entries) seen.add(e.entry_type);
    return Array.from(seen);
  }, [entries]);

  const filteredAndSorted = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = entries.filter((entry) => {
      if (filter === "earned" && entry.amount <= 0) return false;
      if (filter === "spent" && entry.amount >= 0) return false;
      if (filter === "escrow" && !ESCROW_TYPES.has(entry.entry_type)) return false;
      if (typeFilter !== "all" && entry.entry_type !== typeFilter) return false;
      if (q) {
        const typeLabel = LEDGER_TYPE_LABELS[entry.entry_type] ?? "";
        const hay = `${entry.userDisplayName} ${entry.username} ${entry.description} ${typeLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "user":
          return a.userDisplayName.localeCompare(b.userDisplayName) * dir;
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
        default:
          return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * dir;
      }
    });
  }, [entries, filter, typeFilter, search, sortBy, sortDir]);

  React.useEffect(() => {
    setPage(1);
  }, [filter, typeFilter, search, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredAndSorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const totalIssued = entries.reduce((sum, e) => (e.amount > 0 ? sum + e.amount : sum), 0);
  const totalSpent = entries.reduce((sum, e) => (e.amount < 0 ? sum + Math.abs(e.amount) : sum), 0);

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

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Total Ledger Events</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-primary">
            {entries.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Platform Credits Issued</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-success">
            +{totalIssued}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Platform Credits Spent / Held</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-destructive">
            -{totalSpent}
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col gap-3 border-b">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>All Platform Transaction History</CardTitle>
              <CardDescription>
                Complete immutable ledger across all users on SideQuest
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(["all", "earned", "spent", "escrow"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  aria-pressed={filter === tab}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full border px-3.5 text-xs font-semibold capitalize transition-colors",
                    filter === tab
                      ? "sq-chip-active border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-input bg-background text-foreground hover:border-primary/40 hover:bg-muted",
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search user, @username, activity, or type..."
                className="h-9 rounded-xl pl-8 pr-3 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CustomSelect
                id="admin-ledger-type-filter"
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
                {filteredAndSorted.length} {filteredAndSorted.length === 1 ? "entry" : "entries"}
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {paginated.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No transactions match this filter yet.
            </p>
          ) : (
            <>
              {/* Mobile Transaction Cards */}
              <div className="divide-y md:hidden">
                {paginated.map((entry) => {
                  const d = new Date(entry.created_at);
                  return (
                    <div key={entry.id} className="flex flex-col gap-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{entry.userDisplayName}</p>
                          <p className="truncate text-xs text-muted-foreground">@{entry.username}</p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 font-mono text-sm font-bold tabular-nums",
                            entry.amount >= 0 ? "text-success" : "text-destructive",
                          )}
                        >
                          {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-foreground">{entry.description}</p>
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
                          onClick={() => toggleSort("user")}
                          className="inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-foreground"
                        >
                          <span>User</span>
                          {renderSortIcon("user")}
                        </button>
                      </th>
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
                    {paginated.map((entry) => {
                      const d = new Date(entry.created_at);
                      return (
                        <tr key={entry.id} className="transition-colors hover:bg-muted/40">
                          <td className="px-4 py-3.5 sm:px-5">
                            <p className="font-semibold text-foreground">{entry.userDisplayName}</p>
                            <p className="text-[11px] text-muted-foreground">@{entry.username}</p>
                          </td>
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
                    {Math.min(safePage * PAGE_SIZE, filteredAndSorted.length)} of{" "}
                    {filteredAndSorted.length}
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
