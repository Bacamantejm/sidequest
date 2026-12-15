import type { Metadata } from "next";
import { BADGE_DEFINITIONS, getLevelProgress, type Profile } from "@sidequest/shared";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEMO_PROFILES } from "@/lib/demo-data";
import { CampusVerifyForm } from "@/components/campus-verify-form";
import { ProfileActions } from "@/components/avatar-upload";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "My Profile & Treat Jar | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const supabase = await createServerSupabaseClient();
  let profile: Profile = DEMO_PROFILES[0]!;
  let unlockedBadgeIds: string[] = ["campus_verified"];
  let isSignedIn = false;

  if (supabase) {
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      isSignedIn = true;
      const [{ data: prof }, { data: ub }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userData.user.id).single(),
        supabase.from("user_badges").select("badge_id").eq("user_id", userData.user.id),
      ]);
      if (prof) profile = prof as Profile;
      if (ub) unlockedBadgeIds = ub.map((b) => b.badge_id as string);
    }
  }

  const progress = getLevelProgress(profile.xp);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{profile.display_name}</h1>
              <p className="text-sm text-muted-foreground">@{profile.username}</p>
            </div>
            {profile.is_campus_verified ? (
              <Badge variant="accent">🎓 Campus Verified ({profile.campus_name})</Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <p className="text-sm">{profile.bio || "Friendly SideQuest community member."}</p>

          <div className="grid grid-cols-3 gap-3 rounded-xl border bg-muted/40 p-4 text-center">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Treat Jar</p>
              <p className="mt-1 text-lg font-extrabold">🍯 {profile.credits_balance}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Level</p>
              <p className="mt-1 text-lg font-extrabold">Lv. {progress.level}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Completed</p>
              <p className="mt-1 text-lg font-extrabold">{profile.quests_completed_count}</p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <span>{profile.xp} XP</span>
              <span>Next level at {progress.nextLevelXp} XP</span>
            </div>
            <progress
              value={progress.progressPercent}
              max={100}
              aria-label="Level progress"
              className="h-3 w-full overflow-hidden rounded-full accent-indigo-600"
            />
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="text-base font-bold">Unlocked Badges</h2>
            <div className="flex flex-wrap gap-2">
              {BADGE_DEFINITIONS.filter((b) => unlockedBadgeIds.includes(b.id)).map((badge) => (
                <Badge key={badge.id} variant="secondary" className="px-3 py-1">
                  <span aria-hidden="true">{badge.icon}</span>
                  <span>{badge.name}</span>
                </Badge>
              ))}
            </div>
          </div>

          <ProfileActions
            userId={profile.id}
            avatarUrl={profile.avatar_url}
            isSignedIn={isSignedIn}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>School or Real-Person Pass</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            Verify a school email (.edu / .edu.ph) via 6-digit OTP to earn the Campus Verified
            badge and unlock campus-only quests.
          </p>
          <CampusVerifyForm alreadyVerified={profile.is_campus_verified} />
        </CardContent>
      </Card>
    </div>
  );
}
