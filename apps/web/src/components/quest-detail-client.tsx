"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  HAPPY_HELPER_STICKERS,
  QUEST_CATEGORY_MAP,
  QUEST_STATUS_LABELS,
  REWARD_TYPE_LABELS,
  SAFETY_REPORT_REASONS,
  SAFETY_REPORT_REASON_LABELS,
  createReviewSchema,
  formatRemainingTime,
  type Quest,
  type QuestApplication,
  type QuestMessage,
  type QuestParticipant,
  type SafetyReportReason,
  type StickerId,
} from "@sidequest/shared";
import {
  AlertTriangle,
  ArrowLeft,
  Send,
  UserPlus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Textarea } from "@/components/ui/textarea";

interface QuestDetailClientProps {
  quest: Quest;
  initialApplications: QuestApplication[];
  initialParticipants: QuestParticipant[];
  initialMessages: QuestMessage[];
  currentUserId: string | null;
}

export function QuestDetailClient({
  quest: initialQuest,
  initialApplications,
  initialParticipants,
  initialMessages,
  currentUserId,
}: QuestDetailClientProps) {
  const router = useRouter();
  const [quest, setQuest] = React.useState<Quest>(initialQuest);
  const [applications, setApplications] = React.useState<QuestApplication[]>(initialApplications);
  const [participants, setParticipants] = React.useState<QuestParticipant[]>(initialParticipants);
  const [messages, setMessages] = React.useState<QuestMessage[]>(initialMessages);
  const [pitch, setPitch] = React.useState("");
  const [chatText, setChatText] = React.useState("");
  const [timerLabel, setTimerLabel] = React.useState<string>(() =>
    initialQuest.due_at
      ? formatRemainingTime(initialQuest.due_at)
      : `${initialQuest.promised_duration_minutes}m target`,
  );

  // Happy-Helper Sticker Review state
  const [revieweeId, setRevieweeId] = React.useState<string>(() => {
    const firstHelper = initialParticipants[0]?.helper_id;
    return firstHelper ?? initialQuest.poster_id;
  });
  const [selectedSticker, setSelectedSticker] = React.useState<StickerId>("shiny_star");
  const [rating, setRating] = React.useState(5);
  const [reviewComment, setReviewComment] = React.useState("");
  const [reviewSubmitted, setReviewSubmitted] = React.useState(false);

  // Help-Me-Now modal + optional evidence upload state
  const [safetyOpen, setSafetyOpen] = React.useState(false);
  const [safetyReason, setSafetyReason] = React.useState<SafetyReportReason>("harassment_or_rude");
  const [safetyDetails, setSafetyDetails] = React.useState("");
  const [evidenceFile, setEvidenceFile] = React.useState<File | null>(null);
  const [submittingSafety, setSubmittingSafety] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const cat = QUEST_CATEGORY_MAP[quest.category];
  const isPoster = Boolean(currentUserId && currentUserId === quest.poster_id);
  const isAcceptedHelper = Boolean(
    currentUserId && participants.some((p) => p.helper_id === currentUserId),
  );

  React.useEffect(() => {
    if (!quest.due_at || quest.status !== "in_progress") return;
    const update = () => setTimerLabel(formatRemainingTime(quest.due_at!));
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [quest.due_at, quest.status]);

  React.useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`quest-room-${quest.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "quest_messages",
          filter: `quest_id=eq.${quest.id}`,
        },
        (payload) => {
          const incoming = payload.new as QuestMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "quests",
          filter: `id=eq.${quest.id}`,
        },
        (payload) => {
          const updated = payload.new as Partial<Quest>;
          setQuest((prev) => ({ ...prev, ...updated }));
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [quest.id]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pitch.trim().length < 5) {
      setFeedback("Write at least 5 characters for your helper pitch.");
      return;
    }

    const supabase = createClient();
    if (!supabase || !currentUserId) {
      if (supabase && !currentUserId) {
        setFeedback("Please sign in first to apply to a quest.");
        return;
      }
      const demoApp: QuestApplication = {
        id: `demo-${Date.now()}`,
        quest_id: quest.id,
        applicant_id: "demo-helper",
        pitch: pitch.trim(),
        status: "pending",
        created_at: new Date().toISOString(),
        applicant: {
          id: "demo-helper",
          username: "you_helper",
          display_name: "You (Demo)",
          avatar_url: null,
          is_campus_verified: true,
          level: 2,
          xp: 120,
          quests_completed_count: 4,
        },
      };
      setApplications((prev) => [demoApp, ...prev]);
      setPitch("");
      setFeedback("Pitch submitted (demo preview)!");
      return;
    }

    const { data, error } = await supabase
      .from("quest_applications")
      .insert({
        quest_id: quest.id,
        applicant_id: currentUserId,
        pitch: pitch.trim(),
      })
      .select(
        "*, applicant:profiles!quest_applications_applicant_id_fkey(id, username, display_name, avatar_url, is_campus_verified, level, xp, quests_completed_count)",
      )
      .single();
    if (error) {
      setFeedback(error.message);
      return;
    }
    if (data) {
      setApplications((prev) => [data as QuestApplication, ...prev]);
    }
    void fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "emit",
        targetUserId: quest.poster_id,
        kind: "quest_apply",
        title: `New application on "${quest.title}"`,
        body: pitch.trim().slice(0, 140),
        href: `/quests/${quest.id}`,
      }),
    }).catch(() => {});
    setPitch("");
    setFeedback("Application sent to the quest poster!");
  };

  const handleAcceptHelper = async (applicationId: string) => {
    const supabase = createClient();
    if (!supabase) {
      const target = applications.find((a) => a.id === applicationId);
      setApplications((prev) =>
        prev.map((a) => (a.id === applicationId ? { ...a, status: "accepted" } : a)),
      );
      if (target) {
        setParticipants((prev) => [
          ...prev,
          {
            id: `part-${Date.now()}`,
            quest_id: quest.id,
            helper_id: target.applicant_id,
            helper_marked_done: false,
            joined_at: new Date().toISOString(),
            helper: target.applicant,
          },
        ]);
      }
      setQuest((prev) => ({
        ...prev,
        status: "in_progress",
        started_at: new Date().toISOString(),
        due_at: new Date(Date.now() + prev.promised_duration_minutes * 60_000).toISOString(),
      }));
      setFeedback("Helper accepted! Safe Talk Box and Promise Timer are now active.");
      return;
    }

    const { error } = await supabase.rpc("accept_quest_applicant", {
      p_application_id: applicationId,
    });
    if (error) {
      setFeedback(error.message);
      return;
    }
    setFeedback("Helper accepted! Safe Talk Box unlocked.");
    router.refresh();
  };

  const handleHelperMarkDone = async () => {
    const supabase = createClient();
    if (!supabase) {
      setQuest((prev) => ({ ...prev, status: "pending_confirmation" }));
      setFeedback("Marked done! Waiting for poster confirmation (demo).");
      return;
    }
    const { error } = await supabase.rpc("mark_quest_done_by_helper", { p_quest_id: quest.id });
    if (error) setFeedback(error.message);
    else {
      setQuest((prev) => ({ ...prev, status: "pending_confirmation" }));
      setFeedback("Marked done! Waiting for the poster to confirm & release Treat Jar rewards.");
    }
  };

  const handleConfirmComplete = async () => {
    const supabase = createClient();
    if (!supabase) {
      setQuest((prev) => ({
        ...prev,
        status: "completed",
        completed_at: new Date().toISOString(),
      }));
      setFeedback("Yay! Quest completed and Treat Jar rewards released (demo).");
      return;
    }
    const { error } = await supabase.rpc("confirm_quest_completion", { p_quest_id: quest.id });
    if (error) setFeedback(error.message);
    else {
      setQuest((prev) => ({
        ...prev,
        status: "completed",
        completed_at: new Date().toISOString(),
      }));
      setFeedback("Quest completed! Treat Jar rewards and XP awarded.");
      router.refresh();
    }
  };

  const handleCancelQuest = async () => {
    const supabase = createClient();
    if (!supabase) {
      setQuest((prev) => ({ ...prev, status: "cancelled" }));
      setFeedback("Quest cancelled and held credits refunded (demo).");
      return;
    }
    const { error } = await supabase.rpc("cancel_quest_and_refund", { p_quest_id: quest.id });
    if (error) setFeedback(error.message);
    else {
      setQuest((prev) => ({ ...prev, status: "cancelled" }));
      setFeedback("Quest cancelled. Any held Treat Jar credits were refunded.");
      router.refresh();
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;

    const supabase = createClient();
    if (!supabase || !currentUserId) {
      if (supabase && !currentUserId) {
        setFeedback("Sign in to send messages in Safe Talk Box.");
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          quest_id: quest.id,
          sender_id: "demo-user",
          content: trimmed,
          message_type: "text",
          created_at: new Date().toISOString(),
          sender: { id: "demo-user", username: "you", display_name: "You", avatar_url: null },
        },
      ]);
      setChatText("");
      return;
    }

    const { error } = await supabase.from("quest_messages").insert({
      quest_id: quest.id,
      sender_id: currentUserId,
      content: trimmed,
      message_type: "text",
    });
    if (error) setFeedback(error.message);
    else {
      setChatText("");
      if (!isPoster) {
        void fetch("/api/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "emit",
            targetUserId: quest.poster_id,
            kind: "safe_talk",
            title: `New Safe Talk message on "${quest.title}"`,
            body: trimmed.slice(0, 140),
            href: `/quests/${quest.id}`,
          }),
        }).catch(() => {});
      }
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = isPoster ? (participants[0]?.helper_id ?? revieweeId) : quest.poster_id;

    const parsed = createReviewSchema.safeParse({
      quest_id: quest.id,
      reviewee_id: targetId,
      rating,
      sticker: selectedSticker,
      comment: reviewComment,
    });
    if (!parsed.success) {
      setFeedback(parsed.error.issues[0]?.message ?? "Check your sticker review fields.");
      return;
    }

    const supabase = createClient();
    if (!supabase || !currentUserId) {
      setReviewSubmitted(true);
      setFeedback("Sticker & review saved (demo)! +10 bonus XP awarded.");
      return;
    }

    const { error } = await supabase.from("quest_reviews").insert({
      quest_id: parsed.data.quest_id,
      reviewer_id: currentUserId,
      reviewee_id: parsed.data.reviewee_id,
      rating: parsed.data.rating,
      sticker: parsed.data.sticker ?? null,
      comment: parsed.data.comment,
    });
    if (error) {
      setFeedback(error.message);
      return;
    }
    setReviewSubmitted(true);
    setFeedback("Happy-Helper Sticker sent! +10 bonus XP awarded.");
    router.refresh();
  };

  const handleHelpMeNow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (safetyDetails.trim().length < 10) {
      setFeedback("Please write at least 10 characters describing what happened.");
      return;
    }

    const supabase = createClient();
    if (!supabase || !currentUserId) {
      setQuest((prev) => ({ ...prev, status: "disputed" }));
      setMessages((prev) => [
        ...prev,
        {
          id: `alert-${Date.now()}`,
          quest_id: quest.id,
          sender_id: "system",
          content:
            "Help-Me-Now activated: This quest and any Treat Jar credits are frozen for safety review.",
          message_type: "safety_alert",
          created_at: new Date().toISOString(),
        },
      ]);
      setSafetyOpen(false);
      setSafetyDetails("");
      setEvidenceFile(null);
      setFeedback("Safety report sent. This quest and its credits are paused for review.");
      return;
    }

    setSubmittingSafety(true);
    try {
      let evidencePath: string | null = null;
      if (evidenceFile) {
        const cleanName = evidenceFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${currentUserId}/${quest.id}-${Date.now()}-${cleanName}`;
        const { error: uploadError } = await supabase.storage
          .from("safety-evidence")
          .upload(path, evidenceFile, { upsert: false });
        if (uploadError) {
          setFeedback(`Evidence upload failed: ${uploadError.message}`);
          return;
        }
        evidencePath = path;
      }

      const { error } = await supabase.rpc("trigger_help_me_now", {
        p_quest_id: quest.id,
        p_reported_user_id: null,
        p_message_id: null,
        p_reason: safetyReason,
        p_details: safetyDetails.trim(),
        p_evidence_url: evidencePath,
      });
      if (error) {
        setFeedback(error.message);
        return;
      }
      setSafetyOpen(false);
      setSafetyDetails("");
      setEvidenceFile(null);
      setQuest((prev) => ({ ...prev, status: "disputed" }));
      void fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "emit",
          targetUserId: quest.poster_id,
          kind: "help_me_now",
          title: `Help-Me-Now Freeze: "${quest.title}"`,
          body: `Safety report (${safetyReason}) logged. Moderators have paused the credits.`,
          href: `/moderation`,
        }),
      }).catch(() => {});
      setFeedback("Safety report sent. Moderators have been notified and credits are paused.");
      router.refresh();
    } finally {
      setSubmittingSafety(false);
    }
  };

  const reviewTargets = isPoster
    ? participants.map((p) => ({
        id: p.helper_id,
        name: p.helper?.display_name ?? "Helper",
      }))
    : [{ id: quest.poster_id, name: quest.poster?.display_name ?? "Quest Poster" }];

  const rewardSummary =
    quest.reward_type === "credits"
      ? `${quest.reward_credits} Credits`
      : REWARD_TYPE_LABELS[quest.reward_type];

  const openSpots = Math.max(0, quest.max_helpers - participants.length);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Quest Board</span>
        </Link>
      </div>

      {/* Mobile Promise Timer + Treat Jar Strip */}
      <section className="grid grid-cols-2 gap-2.5 md:hidden" aria-label="Quest timer and reward">
        <div className="flex flex-col gap-0.5 rounded-2xl border bg-card p-3.5 shadow-soft">
          <span className="text-[11px] font-semibold text-muted-foreground">Promise Timer</span>
          <span className="font-mono text-lg font-bold tabular-nums text-primary">{timerLabel}</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-2xl bg-secondary p-3.5 text-secondary-foreground shadow-soft">
          <span className="text-[11px] font-semibold">Treat Jar</span>
          <span className="truncate font-mono text-lg font-bold tabular-nums">{rewardSummary}</span>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Column (8 cols): Quest Card + Safe Talk Box + Applications + Reviews */}
        <div className="flex flex-col gap-6 lg:col-span-8">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{cat.shortLabel}</Badge>
                  {quest.is_campus_only ? <Badge variant="accent">Campus Only</Badge> : null}
                </div>
                <Badge variant={quest.status === "disputed" ? "destructive" : "accent"}>
                  {QUEST_STATUS_LABELS[quest.status]}
                </Badge>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{quest.title}</h1>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {quest.description}
              </p>

              {/* Team-Up Squad */}
              <div className="flex flex-col gap-3 border-t pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold">
                    {quest.max_helpers > 1
                      ? `Team-Up Squad (${participants.length + 1} of ${quest.max_helpers + 1} filled)`
                      : `Quest Squad (${participants.length} of ${quest.max_helpers} helper)`}
                  </h2>
                  {openSpots > 0 ? (
                    <span className="text-xs font-semibold text-primary">
                      {openSpots} helper {openSpots === 1 ? "spot" : "spots"} open
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border bg-muted p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                      Quest Host
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {quest.poster?.display_name ?? "Hero"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      @{quest.poster?.username ?? "host"} • Lv. {quest.poster?.level ?? 1}
                    </p>
                  </div>

                  {participants.map((p, idx) => (
                    <div key={p.id} className="rounded-xl border bg-muted p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-success">
                        Helper {idx + 1}
                      </p>
                      <p className="mt-1 text-sm font-bold">
                        {p.helper?.display_name ?? "Helper"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        @{p.helper?.username ?? "helper"} • Lv. {p.helper?.level ?? 1}
                      </p>
                    </div>
                  ))}

                  {openSpots > 0 && quest.status !== "completed" && quest.status !== "cancelled" ? (
                    <a
                      href="#apply-board"
                      className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3.5 text-center text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>{quest.max_helpers > 1 ? "Join Team-Up" : "Apply to Help"}</span>
                    </a>
                  ) : null}
                </div>
              </div>

              {feedback ? (
                <div
                  role="status"
                  aria-live="polite"
                  key={feedback}
                  className="animate-in fade-in slide-in-from-top-1 rounded-xl border border-accent-foreground/15 bg-accent p-3 text-sm text-accent-foreground duration-300"
                >
                  {feedback}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Safe Talk Box */}
          <Card className="flex flex-col">
            <CardHeader className="border-b pb-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Safe Talk Box</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Moderated campus quest chat • Auto-logs for safety
                  </p>
                </div>
                <Badge variant="accent" className="gap-1.5">
                  <span
                    className="sq-pulse-dot inline-block h-2 w-2 rounded-full bg-success"
                    aria-hidden="true"
                  />
                  <span>Live</span>
                </Badge>
              </div>
              <p className="mt-3 rounded-xl bg-secondary px-3 py-2 text-xs font-medium text-secondary-foreground">
                Safety rule: Keep chats here. Never share passwords, verification codes, or private home
                addresses.
              </p>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-4">
              <ul className="talk-box-scroll flex flex-col gap-2.5 pr-1">
                {messages.length === 0 ? (
                  <li className="py-8 text-center text-sm text-muted-foreground">
                    Safe Talk Box unlocks once a helper is picked!
                  </li>
                ) : (
                  messages.map((msg) => {
                    const mine =
                      msg.message_type === "text" &&
                      (msg.sender_id === currentUserId || msg.sender_id === "demo-user");
                    return (
                      <li
                        key={msg.id}
                        className={
                          msg.message_type === "safety_alert"
                            ? "animate-in fade-in slide-in-from-bottom-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-semibold text-destructive duration-300"
                            : msg.message_type === "system"
                              ? "animate-in fade-in rounded-xl bg-muted p-2.5 text-center text-xs text-muted-foreground duration-300"
                              : mine
                                ? "animate-in fade-in slide-in-from-bottom-2 ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm text-primary-foreground shadow-soft duration-300"
                                : "animate-in fade-in slide-in-from-bottom-2 mr-auto max-w-[85%] rounded-2xl rounded-bl-md bg-muted px-4 py-3 text-sm duration-300"
                        }
                      >
                        {msg.message_type === "text" ? (
                          <p
                            className={
                              mine
                                ? "mb-1 text-right text-xs font-bold text-primary-foreground/80"
                                : "mb-1 text-xs font-bold text-primary"
                            }
                          >
                            {msg.sender?.display_name ?? "Member"}
                          </p>
                        ) : null}
                        <p>{msg.content}</p>
                      </li>
                    );
                  })
                )}
              </ul>

              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                <label htmlFor="safe-talk-input" className="visually-hidden">
                  Send a message in Safe Talk Box
                </label>
                <Input
                  id="safe-talk-input"
                  name="message"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder="Message your quest partner..."
                  className="min-w-0 flex-1"
                />
                <Button type="submit" aria-label="Send message" className="shrink-0 gap-1.5 px-3.5 sm:px-4">
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Pick-Your-Helper Applications */}
          <Card id="apply-board">
            <CardHeader>
              <CardTitle>Pick-Your-Helper Board ({applications.length})</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {quest.status === "open" && !isPoster ? (
                <form onSubmit={handleApply} className="flex flex-col gap-2">
                  <label htmlFor="helper-pitch" className="text-sm font-semibold">
                    Offer to help (send a short friendly pitch)
                  </label>
                  <Textarea
                    id="helper-pitch"
                    name="pitch"
                    value={pitch}
                    onChange={(e) => setPitch(e.target.value)}
                    placeholder="Share why you'd be a great helper for this quest..."
                  />
                  <div>
                    <Button type="submit" size="sm" className="w-full sm:w-auto">
                      Raise Hand to Help
                    </Button>
                  </div>
                </form>
              ) : null}

              <ul className="flex flex-col gap-3">
                {applications.map((app) => (
                  <li key={app.id} className="rounded-xl border p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">
                          {app.applicant?.display_name ?? "Helper"}
                        </span>
                        {app.applicant?.is_campus_verified ? (
                          <Badge variant="accent">Verified</Badge>
                        ) : null}
                        <Badge variant="outline">Lv. {app.applicant?.level ?? 1}</Badge>
                      </div>
                      <Badge variant={app.status === "accepted" ? "accent" : "outline"}>
                        {app.status}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{app.pitch}</p>
                    {(quest.status === "open" ||
                      (quest.status === "in_progress" &&
                        participants.length < quest.max_helpers)) &&
                    app.status === "pending" &&
                    (isPoster || !currentUserId) ? (
                      <div className="mt-3">
                        <Button size="sm" onClick={() => handleAcceptHelper(app.id)}>
                          Pick This Helper
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {quest.status === "completed" && !reviewSubmitted && reviewTargets.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Send a Happy-Helper Sticker</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmitReview} className="flex flex-col gap-3">
                  {reviewTargets.length > 1 ? (
                    <div className="flex flex-col gap-1">
                      <label htmlFor="review-target" className="text-sm font-semibold">
                        Helper to thank
                      </label>
                      <select
                        id="review-target"
                        value={revieweeId}
                        onChange={(e) => setRevieweeId(e.target.value)}
                        className="sq-field-control rounded-xl border px-3 text-sm"
                      >
                        {reviewTargets.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    {HAPPY_HELPER_STICKERS.map((s) => (
                      <Button
                        key={s.id}
                        type="button"
                        size="sm"
                        variant={selectedSticker === s.id ? "default" : "outline"}
                        onClick={() => setSelectedSticker(s.id)}
                        aria-pressed={selectedSticker === s.id}
                      >
                        <span aria-hidden="true">{s.emoji}</span>
                        <span>{s.label}</span>
                      </Button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="review-rating" className="text-sm font-semibold">
                      Rating:
                    </label>
                    <select
                      id="review-rating"
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                      className="sq-field-control rounded-xl border bg-card px-3 text-sm"
                    >
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>
                          {r} Stars
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Say thanks to your helper!"
                  />
                  <Button type="submit" size="sm">
                    Send Sticker (+10 Bonus XP)
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </div>

        {/* Right Sidebar (4 cols): Promise Timer + Hold-the-Treat Jar + Safety Control */}
        <aside className="flex flex-col gap-6 lg:sticky lg:top-24 lg:col-span-4">
          <Card className="hidden md:block">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Promise Timer</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <p className="font-mono text-3xl font-bold tabular-nums text-primary">
                {timerLabel}
              </p>
              <p className="text-xs text-muted-foreground">
                Target completion window: {quest.promised_duration_minutes} mins. Auto-extends if
                both peers agree.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Hold-the-Treat Jar</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center justify-between rounded-xl bg-secondary p-4 text-secondary-foreground">
                <span className="text-xs font-semibold">
                  {quest.reward_type === "credits" ? "Credits Held" : "Reward Type"}
                </span>
                <span className="font-mono text-lg font-bold tabular-nums">{rewardSummary}</span>
              </div>
              {quest.reward_details ? (
                <p className="text-xs text-muted-foreground">{quest.reward_details}</p>
              ) : null}

              {quest.status === "in_progress" && isAcceptedHelper ? (
                <Button variant="secondary" onClick={handleHelperMarkDone} className="w-full">
                  Mark Quest Done
                </Button>
              ) : null}

              {(quest.status === "in_progress" || quest.status === "pending_confirmation") &&
              (isPoster || !currentUserId) ? (
                <Button variant="success" onClick={handleConfirmComplete} className="w-full">
                  Confirm &amp; Release Credits
                </Button>
              ) : null}

              {(quest.status === "open" || quest.status === "in_progress") && isPoster ? (
                <Button variant="outline" onClick={handleCancelQuest} className="w-full">
                  Cancel &amp; Refund
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card className="border-destructive/25 bg-destructive/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-destructive">Safety Control</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-xs text-foreground/80">
                Feel unsafe or spotted a rule violation? Freeze this quest to pause credits and
                alert moderators.
              </p>
              <Button
                variant="destructive"
                onClick={() => setSafetyOpen(true)}
                className="w-full"
              >
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <span>Help-Me-Now Freeze</span>
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>


      <ModalDialog
        open={safetyOpen}
        onClose={() => setSafetyOpen(false)}
        title="Help-Me-Now Safety Alert"
        description="Pressing Submit immediately freezes this quest and any Treat Jar credits, and alerts our safety moderators."
        lightDismiss={false}
      >
        <form onSubmit={handleHelpMeNow} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="safety-reason" className="text-sm font-semibold">
              What happened?
            </label>
            <select
              id="safety-reason"
              value={safetyReason}
              onChange={(e) => setSafetyReason(e.target.value as SafetyReportReason)}
              className="sq-field-control rounded-lg border border-input bg-card px-3 text-sm"
            >
              {SAFETY_REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {SAFETY_REPORT_REASON_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="safety-details" className="text-sm font-semibold">
              Details for moderators
            </label>
            <Textarea
              id="safety-details"
              required
              minLength={10}
              value={safetyDetails}
              onChange={(e) => setSafetyDetails(e.target.value)}
              placeholder="Tell us what went wrong so we can step in right away..."
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="safety-evidence" className="text-sm font-semibold">
              Optional Screenshot Evidence (PNG/JPG/WEBP, max 5MB)
            </label>
            <input
              id="safety-evidence"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
              className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-xs file:font-semibold"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" autoFocus onClick={() => setSafetyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={submittingSafety}>
              {submittingSafety ? "Submitting..." : "Freeze Quest & Report"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
