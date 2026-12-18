import type { Metadata } from "next";
import Link from "next/link";
import { getActorFromSupabase, getCurrentSession } from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/demo-auth";
import { listAllDemoAccounts } from "@/lib/demo-store";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listSupabaseAdminUsers } from "@/lib/supabase/admin-users";
import { getSupportThreadsForActorAsync } from "@/lib/support-chat-store";
import { SupportChatClient } from "@/components/support-chat-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Support Chat | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const session = await getCurrentSession();
  const actor = session.demoUser ?? (await getActorFromSupabase());

  if (!actor) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card className="p-8 text-center">
          <h1 className="text-2xl font-bold">Sign in to open Support Chat</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Connect directly with SideQuest Admins and Super Admin for account approvals, safety
            help, or inquiries.
          </p>
          <div className="mt-5">
            <Link href="/auth/login">
              <Button className="rounded-xl">Sign In</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const initialThreads = await getSupportThreadsForActorAsync(actor);
  const allAccounts = isSupabaseConfigured()
    ? await listSupabaseAdminUsers()
    : listAllDemoAccounts();
  const directory = isAdminRole(actor.role)
    ? allAccounts.filter((u) => u.id !== actor.id)
    : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 border-b pb-5">
        <h1 className="text-3xl font-bold tracking-tight">
          {isAdminRole(actor.role) ? "Admin Support Inbox" : "Admin Support Chat"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isAdminRole(actor.role)
            ? "View every user's messages (even unread ones), reply in real time, or start a direct chat with any user."
            : "Chat directly with SideQuest Admins and Super Admin."}
        </p>
      </div>

      <SupportChatClient
        actor={actor}
        initialThreads={initialThreads}
        directory={directory}
      />
    </div>
  );
}
