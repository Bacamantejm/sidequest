import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { SafetyReport } from "@sidequest/shared";
import { createServerSupabaseClient, getCurrentSession } from "@/lib/supabase/server";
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
    isModerator =
      session.profile?.role === "moderator" || session.profile?.role === "admin";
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
          <h1 className="text-3xl font-bold tracking-tight">Help-Me-Now Moderation Queue</h1>
          <p className="text-sm text-muted-foreground">
            Disputed quests and frozen Treat Jar escrow tickets awaiting moderator review.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border bg-card px-4 py-3 shadow-soft">
            <p className="text-xs font-semibold text-muted-foreground">Active Freezes</p>
            <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-destructive">
              {openCount}
            </p>
          </div>
          <div className="rounded-xl border bg-card px-4 py-3 shadow-soft">
            <p className="text-xs font-semibold text-muted-foreground">Total Tickets</p>
            <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-amber-800">
              {reports.length}
            </p>
          </div>
          <div className="rounded-xl border bg-card px-4 py-3 shadow-soft">
            <p className="text-xs font-semibold text-muted-foreground">Resolved</p>
            <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-success">
              {resolvedCount}
            </p>
          </div>
        </div>
      </div>

      <ModerationQueueClient initialReports={reports} isModerator={isModerator} />
    </div>
  );
}
