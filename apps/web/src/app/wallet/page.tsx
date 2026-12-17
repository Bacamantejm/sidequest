import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentSession } from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/demo-auth";
import { getAllPlatformLedgerEntries, getDemoWalletSnapshot } from "@/lib/demo-wallet";
import { AdminTransactionsClient } from "@/components/admin-transactions-client";
import { WalletClient } from "@/components/wallet-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Treat Jar Wallet | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const session = await getCurrentSession();
  const isAdmin = isAdminRole(session.demoUser?.role ?? session.profile?.role);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 border-b pb-5">
        <h1 className="text-3xl font-bold tracking-tight">
          {isAdmin ? "Platform Transaction History" : "Treat Jar Wallet"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isAdmin
            ? "Clear, platform-wide Treat Jar credit ledger across all users."
            : "Track your available credits, daily check-in streak, tips, and full transaction ledger."}
        </p>
      </div>

      {isAdmin ? (
        <AdminTransactionsClient entries={getAllPlatformLedgerEntries()} />
      ) : session.demoUser ? (
        <WalletClient initialSnapshot={getDemoWalletSnapshot(session.demoUser)} />
      ) : (
        <Card className="p-8 text-center">
          <p className="text-base font-bold">Sign in to view your Treat Jar Wallet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            New accounts start with 100 Treat Jar credits, daily check-ins, and full transaction
            history.
          </p>
          <div className="mt-4">
            <Link href="/auth/login" tabIndex={-1}>
              <Button>Sign In / Create Account</Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
