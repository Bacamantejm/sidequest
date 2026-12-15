"use client";

import * as React from "react";
import { SAFETY_REPORT_REASON_LABELS, type SafetyReport } from "@sidequest/shared";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ModerationQueueClientProps {
  initialReports: SafetyReport[];
  isModerator: boolean;
}

export function ModerationQueueClient({
  initialReports,
  isModerator,
}: ModerationQueueClientProps) {
  const [reports, setReports] = React.useState<SafetyReport[]>(initialReports);
  const [notesById, setNotesById] = React.useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const handleResolve = async (
    reportId: string,
    resolution: "refund" | "release" | "dismiss",
  ) => {
    const notes = (notesById[reportId] ?? "").trim() || `Resolved via ${resolution}`;
    const supabase = createClient();

    if (!supabase) {
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status: resolution === "dismiss" ? "dismissed" : "resolved",
                moderator_notes: notes,
              }
            : r,
        ),
      );
      setStatusMessage(`Report updated (${resolution}) in demo mode.`);
      return;
    }

    const { error } = await supabase.rpc("resolve_safety_report", {
      p_report_id: reportId,
      p_escrow_resolution: resolution,
      p_moderator_notes: notes,
    });

    if (error) {
      setStatusMessage(error.message);
      return;
    }

    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status: resolution === "dismiss" ? "dismissed" : "resolved",
              moderator_notes: notes,
              resolved_at: new Date().toISOString(),
            }
          : r,
      ),
    );
    setStatusMessage(`Safety report resolved (${resolution}).`);
  };

  return (
    <div className="flex flex-col gap-4">
      {statusMessage ? (
        <p role="status" aria-live="polite" className="rounded-xl border bg-accent p-3 text-sm">
          {statusMessage}
        </p>
      ) : null}

      {reports.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-base font-semibold">No safety reports in the queue right now.</p>
        </Card>
      ) : (
        reports.map((report) => (
          <Card key={report.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  {SAFETY_REPORT_REASON_LABELS[report.reason]}
                </CardTitle>
                <Badge variant={report.status === "open" ? "destructive" : "accent"}>
                  {report.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p>{report.details}</p>
              {report.quest_id ? (
                <p className="text-xs text-muted-foreground">Quest ID: {report.quest_id}</p>
              ) : null}
              {report.evidence_url ? (
                <p className="text-xs text-muted-foreground">
                  Evidence stored at: <code>{report.evidence_url}</code>
                </p>
              ) : null}
              {report.moderator_notes ? (
                <p className="rounded-lg bg-muted p-2.5 text-xs">
                  <strong>Moderator notes:</strong> {report.moderator_notes}
                </p>
              ) : null}

              {report.status === "open" && isModerator ? (
                <div className="flex flex-col gap-2 border-t pt-3">
                  <label htmlFor={`notes-${report.id}`} className="text-xs font-semibold">
                    Resolution Notes
                  </label>
                  <Input
                    id={`notes-${report.id}`}
                    value={notesById[report.id] ?? ""}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [report.id]: e.target.value }))
                    }
                    placeholder="Document your moderator decision..."
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleResolve(report.id, "refund")}
                    >
                      Refund Poster & Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleResolve(report.id, "release")}
                    >
                      Release Escrow & Complete
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleResolve(report.id, "dismiss")}
                    >
                      Dismiss & Resume Quest
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
