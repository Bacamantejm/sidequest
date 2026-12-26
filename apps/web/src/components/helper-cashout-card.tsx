"use client";

import * as React from "react";
import { Banknote, CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import type { PayoutMethod, PayoutRequestRecord } from "@/lib/payout-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CustomSelect } from "@/components/ui/custom-select";
import { Input } from "@/components/ui/input";

export function HelperCashoutCard() {
  const [payouts, setPayouts] = React.useState<PayoutRequestRecord[]>([]);
  const [feePercent, setFeePercent] = React.useState(5);
  const [creditsAmount, setCreditsAmount] = React.useState("100");
  const [payoutMethod, setPayoutMethod] = React.useState<PayoutMethod>("gcash");
  const [accountName, setAccountName] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMsg, setStatusMsg] = React.useState<{ text: string; isError: boolean } | null>(null);

  React.useEffect(() => {
    fetch("/api/payments/payouts")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { payouts?: PayoutRequestRecord[]; platformFeePercent?: number } | null) => {
        if (d?.payouts) setPayouts(d.payouts);
        if (typeof d?.platformFeePercent === "number") setFeePercent(d.platformFeePercent);
      })
      .catch(() => {});
  }, []);

  const numericCredits = Math.max(0, Math.floor(Number(creditsAmount) || 0));
  const feeCredits = Math.round((numericCredits * feePercent) / 100);
  const netPhp = Math.max(0, numericCredits - feeCredits);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/payments/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creditsAmount: numericCredits,
          payoutMethod,
          accountName,
          accountNumber,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        payouts?: PayoutRequestRecord[];
        error?: string;
      } | null;

      if (!res.ok) {
        setStatusMsg({ text: data?.error || "Unable to submit cash-out request.", isError: true });
        return;
      }
      if (data?.payouts) setPayouts(data.payouts);
      setAccountNumber("");
      setStatusMsg({
        text: `Cash-out request for ₱${netPhp} submitted for Super Admin approval!`,
        isError: false,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Banknote className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <span>Helper Cash-Out (Withdraw Earnings)</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Convert earned Treat Jar Credits into real PHP (₱) via GCash, Maya, or Bank Transfer.
          </p>
        </div>
        <Badge variant="secondary" className="self-start text-xs">
          Platform Fee: {feePercent}%
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="cashout-credits" className="text-xs font-semibold">
              Credits to Withdraw (min 50)
            </label>
            <Input
              id="cashout-credits"
              type="number"
              min={50}
              step={10}
              value={creditsAmount}
              onChange={(e) => setCreditsAmount(e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="cashout-method" className="text-xs font-semibold">
              Payout Method
            </label>
            <CustomSelect
              id="cashout-method"
              value={payoutMethod}
              onChange={(val) => setPayoutMethod(val as PayoutMethod)}
              options={[
                { value: "gcash", label: "GCash" },
                { value: "maya", label: "Maya" },
                { value: "bank", label: "Bank Transfer" },
              ]}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="cashout-name" className="text-xs font-semibold">
              Account Name
            </label>
            <Input
              id="cashout-name"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Juan Dela Cruz"
              required
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="cashout-number" className="text-xs font-semibold">
              Mobile / Account No.
            </label>
            <Input
              id="cashout-number"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="0917..."
              required
            />
          </div>

          <div className="flex flex-col gap-3 rounded-xl border bg-muted/30 px-4 py-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between lg:col-span-4">
            <div className="text-xs text-muted-foreground">
              Net Payout:{" "}
              <span className="font-mono text-sm font-bold text-success">₱{netPhp}</span>{" "}
              <span className="text-[11px]">
                ({numericCredits} Cr − {feeCredits} Cr {feePercent}% fee)
              </span>
            </div>
            <Button
              type="submit"
              disabled={submitting || numericCredits < 50}
              className="w-full rounded-xl sm:w-auto"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                "Request Cash-Out"
              )}
            </Button>
          </div>
        </form>

        {statusMsg ? (
          <p
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              statusMsg.isError
                ? "border-destructive/20 bg-destructive/10 text-destructive"
                : "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {statusMsg.text}
          </p>
        ) : null}

        {payouts.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Recent Cash-Out Requests
            </p>
            <div className="divide-y rounded-xl border">
              {payouts.slice(0, 5).map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      ₱{p.netAmountPhp} via {p.payoutMethod.toUpperCase()} ({p.accountNumber})
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {p.creditsAmount} Cr • {new Date(p.createdAt).toLocaleDateString()}
                      {p.adminNote ? ` • ${p.adminNote}` : ""}
                    </p>
                  </div>
                  <Badge
                    variant={
                      p.status === "paid" || p.status === "approved"
                        ? "success"
                        : p.status === "rejected"
                          ? "destructive"
                          : "secondary"
                    }
                    className="gap-1 capitalize"
                  >
                    {p.status === "paid" || p.status === "approved" ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : p.status === "rejected" ? (
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3 w-3" aria-hidden="true" />
                    )}
                    {p.status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
