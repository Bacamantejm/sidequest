import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { isCampusEmailDomain } from "@sidequest/shared";
import { getCurrentSession } from "@/lib/supabase/server";
import { PostQuestForm } from "@/components/post-quest-form";

export const metadata: Metadata = {
  title: "Post a Quest | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function NewQuestPage() {
  const session = await getCurrentSession();
  const canPostCampusOnly = Boolean(
    session.profile?.is_campus_verified ||
      (session.demoUser ? isCampusEmailDomain(session.demoUser.email) : false),
  );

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
