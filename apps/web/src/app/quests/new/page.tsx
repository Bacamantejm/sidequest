import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { isCampusEmailDomain } from "@sidequest/shared";
import { getCurrentSession } from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/demo-auth";
import { PostQuestForm } from "@/components/post-quest-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Post a Quest | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function NewQuestPage() {
  const session = await getCurrentSession();
  if (!session.userId) {
    redirect("/auth/login?next=%2Fquests%2Fnew&reason=post-quest");
  }
  const isAdmin = isAdminRole(session.demoUser?.role ?? session.profile?.role);
  const canPostCampusOnly = Boolean(
    session.profile?.is_campus_verified ||
      (session.demoUser ? isCampusEmailDomain(session.demoUser.email) : false),
  );

  if (isAdmin) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Administrator Account</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Administrator accounts manage platform approvals, moderation, and user support rather
            than posting peer SideQuests.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/admin">
              <Button className="rounded-xl">Open Admin Console</Button>
            </Link>
            <Link href="/">
              <Button variant="outline" className="rounded-xl">
                Back to Quest Board
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-col gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Quest Board</span>
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Post a New SideQuest</h1>
        <p className="text-sm text-muted-foreground">
          Pick a category, choose how to thank your helper (Skill Swap, Treat Jar Credits, Cash
          Handoff, or Free Favor), and set a Promise Timer.
        </p>
      </div>
      <PostQuestForm canPostCampusOnly={canPostCampusOnly} />
    </div>
  );
}
