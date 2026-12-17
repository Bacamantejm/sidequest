"use client";

import * as React from "react";
import { CreditCard, Loader2, Sparkles } from "lucide-react";
import { PAYMONGO_TOPUP_PACKAGES } from "@/lib/paymongo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function PaymongoTopUpCard() {
  const [loadingId, setLoadingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleCheckout = async (packageId: string) => {
    setError(null);
    setLoadingId(packageId);
    try {
      const res = await fetch("/api/payments/paymongo/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId }),
      });
      const data = (await res.json().catch(() => null)) as {
        checkoutUrl?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.checkoutUrl) {
        setError(data?.error || "Unable to start PayMongo checkout.");
        return;
      }

      window.location.assign(data.checkoutUrl);
    } catch {
      setError("Network error while connecting to PayMongo.");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CreditCard className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>Top Up Treat Jar Credits (Real Money)</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Pay securely via GCash, Maya, GrabPay, or Credit/Debit Card powered by PayMongo.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["GCash", "Maya", "GrabPay", "Cards"].map((method) => (
            <Badge key={method} variant="secondary" className="text-[11px]">
              {method}
            </Badge>
          ))}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PAYMONGO_TOPUP_PACKAGES.map((pkg) => (
            <div
              key={pkg.id}
              className="flex flex-col justify-between gap-3 rounded-xl border bg-background/60 p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-lg font-extrabold text-foreground">
                    ₱{pkg.pricePhp}
                  </span>
                  {pkg.bonusCredits > 0 ? (
                    <Badge variant="accent" className="gap-1 text-[10px]">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />+{pkg.bonusCredits} Bonus
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-sm font-semibold text-primary">{pkg.label}</p>
              </div>
              <Button
                type="button"
                onClick={() => handleCheckout(pkg.id)}
                disabled={loadingId !== null}
                className="w-full rounded-xl"
              >
                {loadingId === pkg.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  `Buy for ₱${pkg.pricePhp}`
                )}
              </Button>
            </div>
          ))}
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-destructive/20 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            {error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
