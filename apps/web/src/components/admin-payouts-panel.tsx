"use client";

import * as React from "react";
import { Banknote, CheckCircle2, Loader2, XCircle } from "lucide-react";
import type { PayoutRequestRecord } from "@/lib/payout-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AdminPayoutsPanel() {
  const [payouts, setPayouts] = React.useState<PayoutRequestRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<{ text: string; isError: boolean } | null>(null);

  React.useEffect(() => {
    fetch("/api/payments/payouts")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { payouts?: PayoutRequestRecord[] } | null) => {
        if (d?.payouts) setPayouts(d.payouts);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleReview = async (
    payoutId: string,
    status: "approved" | "paid" | "rejected",
    adminNote?: string,
  ) => {
    setBusyId(payoutId);
    setMsg(null);
    try {
      const res = await fetch("/api/payments/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "review", payoutId, status, adminNote }),
      });
      const data = (await res.json().catch(() => null)) as {
        payouts?: PayoutRequestRecord[];
        error?: string;
      } | null;
      if (!res.ok) {
        setMsg({ text: data?.error || "Failed to update payout.", isError: true });
        return;
      }
      if (data?.payouts) setPayouts(data.payouts);
      setMsg({ text: `Payout marked ${status.toUpperCase()}.`, isError: false });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-1 border-b sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Banknote className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <span>Helper Cash-Out Queue</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Review GCash, Maya, and Bank payout requests. Rejecting automatically refunds credits.
          </p>
        </div>
        <Badge variant="secondary">{payouts.filter((p) => p.status === "pending").length} Pending</Badge>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 pt-4">
        {msg ? (
          <p
            role="status"
            className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
              msg.isError
                ? "border-destructive/20 bg-destructive/10 text-destructive"
                : "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {msg.text}
          </p>
        ) : null}

        {loading ? (
          <div className="flex items-center justify-center py-10 text-xs text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Loading payout requests...
          </div>
        ) : payouts.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No helper cash-out requests yet.
          </p>
        ) : (
          <div className="divide-y rounded-xl border">
            {payouts.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">{p.userName}</span>
                    <Badge variant="secondary" className="uppercase">
                      {p.payoutMethod}
                    </Badge>
                    <Badge
                      variant={
                        p.status === "paid" || p.status === "approved"
                          ? "success"
                          : p.status === "rejected"
                            ? "destructive"
                            : "secondary"
                      }
                      className="capitalize"
                    >
                      {p.status}
                    </Badge>
                  </div>
                  <p className="mt-1 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
                    Net: <span className="font-mono font-bold text-foreground">₱{p.netAmountPhp}</span>{" "}
                    ({p.creditsAmount} Cr • {p.feePercent}% fee) → {p.accountName} ({p.accountNumber})
                  </p>
                  <p className="mt-0.5 break-words text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
                    {p.userEmail} • {new Date(p.createdAt).toLocaleString()}
                  </p>
                </div>

                {p.status === "pending" || p.status === "approved" ? (
                  <div className="flex flex-wrap gap-2">
                    {p.status === "pending" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId === p.id}
                        onClick={() => handleReview(p.id, "approved", "Approved by admin")}
                        className="rounded-xl"
                      >
                        Approve
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === p.id}
                      onClick={() => handleReview(p.id, "paid", "Sent via " + p.payoutMethod.toUpperCase())}
                      className="gap-1 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark Paid
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === p.id}
                      onClick={() => handleReview(p.id, "rejected", "Rejected by admin (credits refunded)")}
                      className="gap-1 rounded-xl text-destructive hover:bg-destructive/10"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
