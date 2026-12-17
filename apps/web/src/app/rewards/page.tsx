import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getCurrentSession } from "@/lib/supabase/server";
import { getDemoWalletSnapshot } from "@/lib/demo-wallet";
import { RewardsShopClient } from "@/components/rewards-shop-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Treat Shop | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function RewardsPage() {
  const session = await getCurrentSession();
  const isSuperAdmin = session.demoUser?.role === "super_admin";

  if (isSuperAdmin) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Super Admin Mode</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Treat Shop perks, boosts, and cosmetics are for community users. Use the Super Admin
            Console or Platform Transaction History to oversee the platform.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/admin">
              <Button className="rounded-xl">Open Super Admin Console</Button>
            </Link>
            <Link href="/wallet">
              <Button variant="outline" className="rounded-xl">
                Platform Transactions
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const snapshot = session.demoUser ? getDemoWalletSnapshot(session.demoUser) : null;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2 border-b pb-6">
        <Badge variant="accent" className="self-start px-3 py-1">
          Treat Jar Rewards
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Treat Shop</h1>
        <p className="max-w-prose text-sm text-muted-foreground sm:text-base">
          Spend your earned Treat Jar credits on quest boosts, streak protection, avatar frames,
          sticker packs, or Community Jar donations.
        </p>
      </div>

      <RewardsShopClient
        initialSnapshot={snapshot}
        isSignedIn={Boolean(session.userId)}
        userName={session.profile?.display_name ?? session.demoUser?.displayName}
      />
    </div>
  );
}
