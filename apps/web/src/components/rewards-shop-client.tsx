"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  TREAT_SHOP_ITEMS,
  type ShopItemCategory,
  type TreatShopItem,
} from "@sidequest/shared";
import type { WalletSnapshot } from "@/lib/demo-wallet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { AVATAR_FRAME_WRAPPERS } from "@/lib/frame-styles";

type CategoryFilter = "all" | ShopItemCategory;

export function RewardsShopClient({
  initialSnapshot,
  isSignedIn,
  userName,
}: {
  initialSnapshot: WalletSnapshot | null;
  isSignedIn: boolean;
  userName?: string | null;
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = React.useState<WalletSnapshot | null>(initialSnapshot);
  const [category, setCategory] = React.useState<CategoryFilter>("all");
  const [donateAmount, setDonateAmount] = React.useState("10");
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ text: string; isError: boolean } | null>(null);

  const items = React.useMemo(() => {
    if (category === "all") return TREAT_SHOP_ITEMS;
    return TREAT_SHOP_ITEMS.filter((i) => i.category === category);
  }, [category]);

  const runAction = async (payload: Record<string, unknown>, successMsg: string) => {
    if (!isSignedIn) {
      router.push("/auth/login");
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; snapshot?: WalletSnapshot };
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
      setNotice({ text: successMsg, isError: false });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const renderItemAction = (item: TreatShopItem) => {
    if (!isSignedIn || !snapshot) {
      return (
        <Link href="/auth/login" tabIndex={-1} className="w-full">
          <Button variant="outline" size="sm" className="w-full rounded-full">
            Sign in to buy
          </Button>
        </Link>
      );
    }

    const owned = snapshot.ownedItems.includes(item.id);
    const isEquipped = snapshot.equippedFrame === item.id;

    if (!item.consumable && owned) {
      if (item.frameClass) {
        return (
          <Button
            size="sm"
            variant={isEquipped ? "secondary" : "outline"}
            disabled={busy}
            onClick={() =>
              runAction(
                { action: "equip_frame", frameId: isEquipped ? null : item.id },
                isEquipped ? `Unequipped ${item.name}` : `Equipped ${item.name}!`,
              )
            }
            className="w-full rounded-full"
          >
            {isEquipped ? "Equipped (Click to remove)" : "Equip Frame"}
          </Button>
        );
      }
      return (
        <Button size="sm" variant="secondary" disabled className="w-full rounded-full">
          Owned
        </Button>
      );
    }

    const canAfford = snapshot.balance >= item.cost;
    const shortBy = Math.max(0, item.cost - snapshot.balance);

    if (!canAfford) {
      return (
        <div className="flex w-full flex-col items-center gap-1.5">
          <Button size="sm" disabled className="w-full rounded-full">
            Need {shortBy} more Credits
          </Button>
          <Link href="/wallet" className="text-[11px] font-semibold text-primary hover:underline">
            Earn more in Wallet →
          </Link>
        </div>
      );
    }

    return (
      <Button
        size="sm"
        disabled={busy}
        onClick={() => runAction({ action: "spend", item: item.id }, `Purchased ${item.name}!`)}
        className="w-full rounded-full"
      >
        Buy for {item.cost} Credits
      </Button>
    );
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Category Filters + Balance */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          {(["all", "boosts", "perks", "cosmetics"] as const).map((cat) => (
            <Button
              key={cat}
              size="sm"
              variant={category === cat ? "default" : "outline"}
              onClick={() => setCategory(cat)}
              className="shrink-0 rounded-full capitalize"
            >
              {cat === "all" ? "All Items" : cat}
            </Button>
          ))}
        </div>

        {snapshot ? (
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="px-3.5 py-1.5 font-mono text-xs tabular-nums">
              Available: {snapshot.balance} Credits
            </Badge>
            <Link href="/wallet" className="text-xs font-semibold text-primary hover:underline">
              View Wallet →
            </Link>
          </div>
        ) : null}
      </div>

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

      {/* Treat Shop Grid */}
      <div className="sq-stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, idx) => (
          <Card
            key={item.id}
            className="sq-lift group/card relative flex flex-col justify-between overflow-hidden p-6 text-center"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              className="pointer-events-none absolute right-0 top-0 h-24 w-24"
            >
              <defs>
                <linearGradient id={`shop-corner-${idx}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#4214D1" />
                  <stop offset="100%" stopColor="#6D4AFF" />
                </linearGradient>
              </defs>
              <path d="M0 0 H120 V120 C112 52 68 8 0 0 Z" fill={`url(#shop-corner-${idx})`} />
            </svg>

            <div className="relative z-10 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {item.category}
              </span>
              <span className="rounded-full bg-primary px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-primary-foreground shadow-sm">
                {item.cost} Cr
              </span>
            </div>

            <div className="relative z-10 my-5 flex flex-col items-center gap-3">
              {item.frameClass ? (
                <div className="py-1">
                  <div className={AVATAR_FRAME_WRAPPERS[item.id] ?? "rounded-full p-1"}>
                    <UserAvatar
                      name={userName || "SideQuest"}
                      className="h-16 w-16 border-2 border-card bg-card text-base text-foreground"
                    />
                  </div>
                </div>
              ) : null}
              <h2 className="text-base font-bold">{item.name}</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
            </div>

            <div className="relative z-10 mt-1 flex justify-center">
              {renderItemAction(item)}
            </div>
          </Card>
        ))}
      </div>

      {/* Community Jar Donation */}
      <Card className="flex flex-col justify-between gap-4 bg-secondary/45 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold">Donate to the Community Jar</h2>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Help fund 15-credit safety refills for campus peers whose Treat Jar drops below 10
            credits.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runAction(
              { action: "donate", amount: Number(donateAmount) },
              `Thank you for donating ${donateAmount} Credits to the Community Jar!`,
            );
          }}
          className="flex w-full shrink-0 items-center gap-2 sm:w-auto"
        >
          <Input
            aria-label="Donation amount"
            type="number"
            min={5}
            max={500}
            value={donateAmount}
            onChange={(e) => setDonateAmount(e.target.value)}
            className="w-24 shrink-0 bg-card font-mono"
            required
          />
          <Button type="submit" disabled={busy || !isSignedIn} className="flex-1 sm:flex-none">
            Donate
          </Button>
        </form>
      </Card>
    </div>
  );
}
