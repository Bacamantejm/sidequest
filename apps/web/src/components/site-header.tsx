import Link from "next/link";
import { ShieldAlert, Sparkles, Trophy, UserCircle2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface SiteHeaderProps {
  isConfigured: boolean;
  userDisplayName?: string | null;
  creditsBalance?: number | null;
  isCampusVerified?: boolean;
  isModerator?: boolean;
}

export function SiteHeader({
  isConfigured,
  userDisplayName,
  creditsBalance,
  isCampusVerified,
  isModerator,
}: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>SideQuest</span>
          </Link>
          {!isConfigured ? (
            <Badge variant="secondary" className="hidden sm:inline-flex">
              Demo Mode (Add Supabase keys to connect)
            </Badge>
          ) : null}
        </div>

        <nav aria-label="Primary" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Link
            href="/"
            className="rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            Quest Board
          </Link>
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            <Trophy className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <span>Neighbor Heroes</span>
          </Link>
          {isModerator || !isConfigured ? (
            <Link
              href="/moderation"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              <ShieldAlert className="h-4 w-4 text-rose-500" aria-hidden="true" />
              <span>Safety Queue</span>
            </Link>
          ) : null}
          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            <UserCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{userDisplayName ?? "Profile"}</span>
            {isCampusVerified ? (
              <Badge variant="accent" className="ml-1">
                🎓 Verified
              </Badge>
            ) : null}
          </Link>
          {typeof creditsBalance === "number" ? (
            <Badge variant="secondary" className="px-3 py-1 text-xs">
              🍯 {creditsBalance} Credits
            </Badge>
          ) : null}
          <Link href="/quests/new">
            <Button size="sm" className="gap-1.5">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Post Quest</span>
            </Button>
          </Link>
          {!userDisplayName ? (
            <Link href="/auth/login">
              <Button size="sm" variant="outline">
                Sign In
              </Button>
            </Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
