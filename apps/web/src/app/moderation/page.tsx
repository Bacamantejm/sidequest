import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { SafetyReport } from "@sidequest/shared";
import { createServerSupabaseClient, getCurrentSession } from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/demo-auth";
import { DEMO_REPORTS } from "@/lib/demo-data";
import { ModerationQueueClient } from "@/components/moderation-queue-client";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Help-Me-Now Moderation Queue | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function ModerationPage() {
  const supabase = await createServerSupabaseClient();
  const session = await getCurrentSession();
  let reports: SafetyReport[] = DEMO_REPORTS;
  let isModerator = !supabase;

  if (supabase) {
    const role = session.demoUser?.role ?? session.profile?.role;
    isModerator = isAdminRole(role) || role === "moderator";
    if (!isModerator) {
      redirect("/");
    }

    const { data } = await supabase
      .from("safety_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    reports = (data as SafetyReport[]) ?? [];
  }

  const openCount = reports.filter((r) => r.status === "open").length;
  const resolvedCount = reports.filter((r) => r.status !== "open").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex flex-col gap-1.5">
          <Badge variant="destructive" className="self-start">
            Campus Safety Console
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight">Safety Moderation Queue</h1>
          <p className="text-sm text-muted-foreground">
            Reported quests and paused credits awaiting review.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
          <div className="rounded-xl border bg-card px-3 py-2.5 shadow-soft sm:px-4 sm:py-3">
            <p className="text-[11px] font-semibold text-muted-foreground sm:text-xs">Active</p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-destructive sm:text-xl">
              {openCount}
            </p>
          </div>
          <div className="rounded-xl border bg-card px-3 py-2.5 shadow-soft sm:px-4 sm:py-3">
            <p className="text-[11px] font-semibold text-muted-foreground sm:text-xs">Total</p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-amber-600 sm:text-xl">
              {reports.length}
            </p>
          </div>
          <div className="rounded-xl border bg-card px-3 py-2.5 shadow-soft sm:px-4 sm:py-3">
            <p className="text-[11px] font-semibold text-muted-foreground sm:text-xs">Resolved</p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-success sm:text-xl">
              {resolvedCount}
            </p>
          </div>
        </div>
      </div>

      <ModerationQueueClient initialReports={reports} isModerator={isModerator} />
    </div>
  );
}
