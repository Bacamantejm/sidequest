import type { Metadata } from "next";
import type { SafetyReport } from "@sidequest/shared";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEMO_REPORTS } from "@/lib/demo-data";
import { ModerationQueueClient } from "@/components/moderation-queue-client";

export const metadata: Metadata = {
  title: "Help-Me-Now Moderation Queue | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function ModerationPage() {
  const supabase = await createServerSupabaseClient();
  let reports: SafetyReport[] = DEMO_REPORTS;
  let isModerator = !supabase;

  if (supabase) {
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userData.user.id)
        .single();
      isModerator = prof?.role === "moderator" || prof?.role === "admin";
    }

    const { data } = await supabase
      .from("safety_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    reports = (data as SafetyReport[]) ?? [];
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Help-Me-Now Moderation Queue</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Disputed quests and frozen Treat Jar escrow tickets awaiting moderator review.
        </p>
      </div>
      <ModerationQueueClient initialReports={reports} isModerator={isModerator} />
    </div>
  );
}
