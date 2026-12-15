import Link from "next/link";
import { ShieldCheck, Sparkles, Timer, Users } from "lucide-react";
import type { Quest } from "@sidequest/shared";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEMO_QUESTS } from "@/lib/demo-data";
import { QuestBoard } from "@/components/quest-board";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createServerSupabaseClient();
  let quests: Quest[] = DEMO_QUESTS;

  if (supabase) {
    const { data } = await supabase
      .from("quests")
      .select(
        "*, poster:profiles!quests_poster_id_fkey(id, username, display_name, avatar_url, is_campus_verified, level)",
      )
      .order("created_at", { ascending: false })
      .limit(50);

    if (data && data.length > 0) {
      quests = data as Quest[];
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="rounded-3xl border bg-gradient-to-br from-indigo-600 via-violet-600 to-amber-500 p-6 text-white shadow-lg sm:p-8">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Peer-to-Peer Skill Sharing & Micro-Quests</span>
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Turn everyday favors & skills into fun SideQuests.
          </h1>
          <p className="mt-2 text-sm text-white/90 sm:text-base">
            Find a Mobile Legends rank duo, get 15-minute homework help, swap Canva skills, or join
            a Team-Up Quest—protected by Safe Talk Box and Hold-the-Treat Jar.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/quests/new">
              <Button size="lg" variant="secondary" className="font-bold">
                + Post a SideQuest
              </Button>
            </Link>
            <Link href="/leaderboard">
              <Button
                size="lg"
                variant="outline"
                className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              >
                👑 Neighbor Heroes
              </Button>
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-3 border-t border-white/20 pt-5 text-xs sm:grid-cols-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Safe Talk Box + Help-Me-Now Freeze</span>
          </div>
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Promise Timer & Hold-the-Treat Jar Escrow</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Team-Up Quests & Campus Verified Badges</span>
          </div>
        </div>
      </section>

      <QuestBoard initialQuests={quests} />
    </div>
  );
}
