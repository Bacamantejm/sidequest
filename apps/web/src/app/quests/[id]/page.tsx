import type { Metadata } from "next";
import Link from "next/link";
import type { Quest, QuestApplication, QuestMessage, QuestParticipant } from "@sidequest/shared";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEMO_APPLICATIONS, DEMO_MESSAGES } from "@/lib/demo-data";
import { getDemoQuestById } from "@/lib/demo-quests-store";
import { QuestDetailClient } from "@/components/quest-detail-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  let title = "Quest Details";
  let description = "View quest details, rewards, and safe chat on SideQuest.";

  if (supabase) {
    const { data } = await supabase
      .from("quests")
      .select("title, description")
      .eq("id", id)
      .maybeSingle();
    if (data) {
      title = data.title as string;
      description = String(data.description || description).slice(0, 160);
    }
  } else {
    const q = getDemoQuestById(id);
    if (q) {
      title = q.title;
      description = q.description.slice(0, 160);
    }
  }

  return {
    title: `${title} | SideQuest`,
    description,
    openGraph: {
      title: `${title} | SideQuest`,
      description,
      type: "article",
    },
    twitter: {
      card: "summary",
      title: `${title} | SideQuest`,
      description,
    },
  };
}

export default async function QuestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  let quest: Quest | undefined = supabase ? undefined : getDemoQuestById(id);
  let applications: QuestApplication[] = supabase
    ? []
    : DEMO_APPLICATIONS.filter((a) => a.quest_id === id);
  let participants: QuestParticipant[] = [];
  let messages: QuestMessage[] = supabase ? [] : DEMO_MESSAGES.filter((m) => m.quest_id === id);
  let currentUserId: string | null = null;

  if (supabase) {
    const { data: userData } = await supabase.auth.getUser();
    currentUserId = userData.user?.id ?? null;

    const { data: qData } = await supabase
      .from("quests")
      .select(
        "*, poster:profiles!quests_poster_id_fkey(id, username, display_name, avatar_url, is_campus_verified, level)",
      )
      .eq("id", id)
      .single();

    if (qData) {
      quest = qData as Quest;
      const [{ data: apps }, { data: parts }, { data: msgs }] = await Promise.all([
        supabase
          .from("quest_applications")
          .select(
            "*, applicant:profiles!quest_applications_applicant_id_fkey(id, username, display_name, avatar_url, is_campus_verified, level, xp, quests_completed_count)",
          )
          .eq("quest_id", id)
          .order("created_at", { ascending: false }),
        supabase
          .from("quest_participants")
          .select(
            "*, helper:profiles!quest_participants_helper_id_fkey(id, username, display_name, avatar_url, is_campus_verified, level)",
          )
          .eq("quest_id", id)
          .order("joined_at", { ascending: true }),
        supabase
          .from("quest_messages")
          .select(
            "*, sender:profiles!quest_messages_sender_id_fkey(id, username, display_name, avatar_url)",
          )
          .eq("quest_id", id)
          .order("created_at", { ascending: true }),
      ]);
      applications = (apps as QuestApplication[]) ?? [];
      participants = (parts as QuestParticipant[]) ?? [];
      messages = (msgs as QuestMessage[]) ?? [];
    }
  }

  if (!quest) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card className="p-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Quest Not Found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This SideQuest may have been completed, removed, or belongs to an older preview link.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/">
              <Button className="rounded-xl">Browse Quest Board</Button>
            </Link>
            <Link href="/support">
              <Button variant="outline" className="rounded-xl">
                Message Admin Support
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <QuestDetailClient
      quest={quest}
      initialApplications={applications}
      initialParticipants={participants}
      initialMessages={messages}
      currentUserId={currentUserId}
    />
  );
}
