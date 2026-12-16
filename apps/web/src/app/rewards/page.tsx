import type { Metadata } from "next";
import { getCurrentSession } from "@/lib/supabase/server";
import { getDemoWalletSnapshot } from "@/lib/demo-wallet";
import { RewardsShopClient } from "@/components/rewards-shop-client";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Treat Shop | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function RewardsPage() {
  const session = await getCurrentSession();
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
