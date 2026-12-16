"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ECONOMY_CONFIG,
  LEDGER_TYPE_LABELS,
  type CreditLedgerEntryType,
} from "@sidequest/shared";
import type { WalletSnapshot } from "@/lib/demo-wallet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type LedgerFilter = "all" | "earned" | "spent" | "escrow";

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
      setNotice({
        text: data.awarded ? `${successMsg} (+${data.awarded} Credits)` : successMsg,
        isError: false,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const filteredLedger = React.useMemo(() => {
    return snapshot.ledger.filter((entry) => {
      if (filter === "earned") return entry.amount > 0;
      if (filter === "spent") return entry.amount < 0;
      if (filter === "escrow") return ESCROW_TYPES.has(entry.entry_type);
      return true;
    });
  }, [snapshot.ledger, filter]);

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
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Available Balance</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-primary sm:text-3xl">
            {snapshot.balance}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Ready to spend</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">In Escrow</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-800 sm:text-3xl">
            {snapshot.inEscrow}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Locked in open quests</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Lifetime Earned</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-success sm:text-3xl">
            +{snapshot.lifetimeEarned}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">All-time rewards</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Lifetime Spent</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
            {snapshot.lifetimeSpent}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Bounties, tips &amp; boosts</p>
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
            <div className="grid grid-cols-7 gap-2 text-center">
              {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                const done = day <= streakDay;
                return (
                  <div
                    key={day}
                    className={cn(
                      "rounded-[10px] border py-2.5 font-mono text-xs font-bold tabular-nums",
                      done
                        ? "border-primary/30 bg-primary text-primary-foreground"
                        : "bg-muted/60 text-muted-foreground",
                    )}
                  >
                    <div>D{day}</div>
                    <div className="mt-0.5 text-[10px] font-medium">
                      {day === 7 ? "+12" : "+2"}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between font-mono text-xs font-semibold tabular-nums">
                <span>Weekly System Cap</span>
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

            <div className="flex flex-wrap items-center gap-2">
              <Button
                disabled={busy || snapshot.checkedInToday}
                onClick={() => runAction({ action: "checkin" }, "Daily check-in claimed!")}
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
            <CardDescription>
              Thank a peer with 100% pass-through tips or spend credits on boosts &amp; perks.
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
              <div className="flex flex-wrap gap-2">
                <Input
                  id="tip-user"
                  placeholder="@username (e.g., kai_roamer)"
                  value={tipUsername}
                  onChange={(e) => setTipUsername(e.target.value)}
                  className="min-w-[160px] flex-1"
                  required
                />
                <Input
                  aria-label="Tip amount"
                  type="number"
                  min={ECONOMY_CONFIG.MIN_TIP}
                  max={ECONOMY_CONFIG.MAX_TIP}
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                  className="w-24 font-mono"
                  required
                />
                <Button type="submit" disabled={busy}>
                  Send Tip
                </Button>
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

      {/* Transaction History Ledger */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col justify-between gap-3 border-b sm:flex-row sm:items-center">
          <div>
            <CardTitle>Transaction History</CardTitle>
            <CardDescription>Immutable ledger of every Treat Jar credit change</CardDescription>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["all", "earned", "spent", "escrow"] as const).map((tab) => (
              <Button
                key={tab}
                size="sm"
                variant={filter === tab ? "default" : "outline"}
                onClick={() => setFilter(tab)}
                className="rounded-full capitalize"
              >
                {tab}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filteredLedger.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No transactions in this view yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <th className="px-5 py-3">Activity</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredLedger.map((entry) => (
                    <tr key={entry.id} className="hover:bg-muted/40">
                      <td className="px-5 py-3.5 font-medium">{entry.description}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant="outline" className="text-[11px]">
                          {LEDGER_TYPE_LABELS[entry.entry_type]}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-muted-foreground">
                        {new Date(entry.created_at).toLocaleDateString()}
                      </td>
                      <td
                        className={cn(
                          "px-5 py-3.5 text-right font-mono font-bold tabular-nums",
                          entry.amount >= 0 ? "text-success" : "text-destructive",
                        )}
                      >
                        {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-muted-foreground">
                        {entry.balance_after}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
