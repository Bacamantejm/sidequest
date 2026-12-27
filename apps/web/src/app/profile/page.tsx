import type { Metadata } from "next";
import Link from "next/link";
import { BADGE_DEFINITIONS, getLevelProgress, type Profile } from "@sidequest/shared";
import { createServerSupabaseClient, getCurrentSession } from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/demo-auth";
import { getWalletSnapshotAsync } from "@/lib/wallet-sync";
import { AVATAR_FRAME_WRAPPERS } from "@/lib/frame-styles";
import { CampusVerifyForm } from "@/components/campus-verify-form";
import { ProfileAvatar } from "@/components/avatar-upload";
import { EditProfileButton } from "@/components/edit-profile-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Profile | SideQuest",
};

export const dynamic = "force-dynamic";

const GUEST_PROFILE: Profile = {
  id: "guest",
  username: "guest",
  display_name: "Guest",
  avatar_url: null,
  bio: "Sign in or create a free account to earn Treat Jar credits, unlock badges, and join quests.",
  role: "user",
  is_campus_verified: false,
  campus_name: null,
  school_email: null,
  credits_balance: 0,
  xp: 0,
  level: 1,
  quests_completed_count: 0,
  is_suspended: false,
  created_at: "",
  updated_at: "",
};

export default async function ProfilePage() {
  const supabase = await createServerSupabaseClient();
  const session = await getCurrentSession();
  let profile: Profile = session.profile ?? GUEST_PROFILE;
  let unlockedBadgeIds: string[] = [];
  const isSignedIn = Boolean(session.userId);
  let email = profile.school_email || "guest@sidequest.local";
  let phone = "";
  let address = "";
  let frameClass: string | undefined;

  const actor = session.demoUser ?? session.supabaseActor;
  if (actor) {
    const wallet = await getWalletSnapshotAsync(actor);
    if (wallet.equippedFrame) {
      frameClass = AVATAR_FRAME_WRAPPERS[wallet.equippedFrame];
    }
  }

  if (supabase && session.userId) {
    const [{ data: userData }, { data: ub }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("user_badges").select("badge_id").eq("user_id", session.userId),
    ]);
    if (userData.user?.email) email = userData.user.email;
    if (ub) unlockedBadgeIds = ub.map((b) => b.badge_id as string);
  } else if (session.demoUser) {
    const demoUser = session.demoUser;
    email = demoUser.email;
    phone = demoUser.phone || "";
    address = demoUser.address || "";
    profile = {
      ...profile,
      id: demoUser.id,
      display_name: demoUser.displayName,
      username: demoUser.username,
      campus_name: demoUser.campusName,
      credits_balance: demoUser.creditsBalance,
      xp: demoUser.xp,
      level: demoUser.level,
      quests_completed_count: demoUser.questsCompletedCount,
      role: demoUser.role === "super_admin" ? "admin" : demoUser.role,
      bio: demoUser.bio || "",
    };
  }

  const progress = getLevelProgress(profile.xp);
  const initials = profile.display_name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex flex-col gap-6">
      {/* Clean Profile Header */}
      <Card className="p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5 sm:items-center sm:gap-4">
            <ProfileAvatar
              userId={profile.id}
              avatarUrl={profile.avatar_url}
              initials={initials}
              isSignedIn={isSignedIn}
              frameClass={frameClass}
            />
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {profile.display_name}
                </h1>
                {profile.is_campus_verified ? (
                  <Badge variant="accent">Campus Verified</Badge>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">
                @{profile.username} • Lv. {progress.level} • {profile.quests_completed_count}{" "}
                completed
                {profile.campus_name ? ` • ${profile.campus_name}` : ""}
              </p>
              {profile.bio ? (
                <p className="mt-0.5 max-w-xl text-sm text-foreground/85">{profile.bio}</p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            <EditProfileButton
              userId={profile.id}
              initialDisplayName={profile.display_name}
              initialEmail={email}
              username={profile.username}
              initialPhone={phone}
              initialCampusName={profile.campus_name ?? ""}
              initialAddress={address}
              initialBio={profile.bio ?? ""}
              isSignedIn={isSignedIn}
            />
          </div>
        </div>
      </Card>

      {/* Clean 2-Column Details Below */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-xl">Treat Jar &amp; Progress</CardTitle>
            <Link href="/wallet" className="text-xs font-semibold text-primary hover:underline">
              Open Wallet →
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="grid grid-cols-3 gap-2 rounded-xl border bg-muted p-3 text-center sm:gap-3 sm:p-4">
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground sm:text-xs">Treat Jar</p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums text-amber-600 sm:text-lg">
                  {profile.credits_balance}
                </p>
              </div>
              <div className="border-x">
                <p className="text-[11px] font-semibold text-muted-foreground sm:text-xs">Level</p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums sm:text-lg">
                  Lv. {progress.level}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Completed</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {profile.quests_completed_count}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between font-mono text-xs font-semibold tabular-nums">
                <span>{profile.xp} XP</span>
                <span className="text-muted-foreground">Next level at {progress.nextLevelXp} XP</span>
              </div>
              <progress
                value={progress.progressPercent}
                max={100}
                aria-label="Level progress"
                className="h-3 w-full overflow-hidden rounded-full accent-[hsl(var(--primary))]"
              />
            </div>

            <div className="flex flex-col gap-2">
              <h2 className="text-base font-bold">Unlocked Badges</h2>
              {unlockedBadgeIds.length === 0 ? (
                <p className="text-sm text-muted-foreground">No badges unlocked yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {BADGE_DEFINITIONS.filter((b) => unlockedBadgeIds.includes(b.id)).map((badge) => (
                    <Badge key={badge.id} variant="secondary" className="px-3 py-1">
                      {badge.name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {isAdminRole(session.demoUser?.role ?? profile.role) ? (
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-xl">Administrator Access</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                You are signed in as{" "}
                <span className="font-semibold text-foreground">
                  {(session.demoUser?.role ?? profile.role) === "super_admin" ? "Super Admin" : "Admin"}
                </span>
                . Campus email verification and user-level onboarding checks are bypassed for your
                account.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/admin"
                  className="inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                >
                  Open Super Admin Console →
                </Link>
                <Link
                  href="/wallet"
                  className="inline-flex h-10 items-center rounded-xl border border-input bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  Platform Transactions
                </Link>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted p-4 text-sm">
                <span>Platform Governance &amp; RBAC Active</span>
                <Link href="/moderation" className="font-semibold text-primary hover:underline">
                  View Safety Queue
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-xl">School or Real-Person Pass</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Verify your school email (.edu or .edu.ph) with a 6-digit code to unlock campus-only
                quests.
              </p>
              <CampusVerifyForm alreadyVerified={profile.is_campus_verified} />

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted p-4 text-sm">
                <span>Good Standing • 0 Help-Me-Now freezes</span>
                <Link href="/moderation" className="font-semibold text-primary hover:underline">
                  View Safety Queue
                </Link>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
