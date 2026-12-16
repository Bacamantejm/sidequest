"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  Menu,
  PlusCircle,
  ShieldAlert,
  Sparkles,
  Trophy,
  UserCircle2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SideQuestIcon } from "@/components/ui/sidequest-icon";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface SiteHeaderProps {
  isConfigured: boolean;
  userDisplayName?: string | null;
  creditsBalance?: number | null;
  isCampusVerified?: boolean;
  isModerator?: boolean;
}

interface NavItem {
  href: string;
  label: string;
  icon: typeof Trophy;
  iconClass?: string;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname.startsWith("/quests/") && pathname !== "/quests/new";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader({
  isConfigured,
  userDisplayName,
  creditsBalance,
  isCampusVerified,
  isModerator,
}: SiteHeaderProps) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const handleSignOut = async () => {
    await fetch("/api/demo-auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "signout" }),
    });
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/auth/login");
    router.refresh();
  };

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const showModeration = Boolean(isModerator) || !isConfigured;

  const navItems: NavItem[] = [
    { href: "/", label: "Quest Board", icon: LayoutGrid },
    { href: "/rewards", label: "Treat Shop", icon: Sparkles },
    { href: "/leaderboard", label: "Neighbor Heroes", icon: Trophy, iconClass: "text-amber-500" },
    { href: "/profile", label: userDisplayName ?? "Profile", icon: UserCircle2 },
  ];

  const hideChrome = pathname.startsWith("/auth");

  if (hideChrome) return null;

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 border-b bg-card/85 backdrop-blur-md transition-shadow duration-300",
          scrolled && "shadow-soft",
        )}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="group flex items-center gap-2.5 rounded-xl font-display text-lg font-bold tracking-tight"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-glow transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-[-8deg] group-hover:scale-110">
              <SideQuestIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>SideQuest</span>
            {!isConfigured ? (
              <Badge variant="secondary" className="ml-1 hidden font-sans lg:inline-flex">
                Demo Mode
              </Badge>
            ) : null}
          </Link>

          {/* Desktop nav */}
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {navItems.map(({ href, label, icon: Icon, iconClass }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition-colors lg:px-3",
                    active ? "text-primary" : "text-foreground/80 hover:text-primary",
                  )}
                >
                  <span>{label}</span>
                  {href === "/profile" && isCampusVerified ? (
                    <Badge variant="accent" className="ml-0.5 px-1.5 py-0 text-[10px]">
                      Verified
                    </Badge>
                  ) : null}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-x-3 -bottom-[1px] h-0.5 origin-center rounded-full bg-primary transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50",
                    )}
                  />
                </Link>
              );
            })}

            {typeof creditsBalance === "number" ? (
              <Link href="/wallet" title="Open Treat Jar Wallet">
                <Badge
                  variant="secondary"
                  className="ml-1 px-3 py-1 font-mono text-xs tabular-nums transition hover:bg-secondary/80"
                >
                  {creditsBalance} Credits
                </Badge>
              </Link>
            ) : null}

            <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />

            <Link href="/quests/new" tabIndex={-1}>
              <Button size="sm" className="gap-1.5 rounded-full px-4">
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>Post Quest</span>
              </Button>
            </Link>
            {!userDisplayName ? (
              <Link href="/auth/login" tabIndex={-1}>
                <Button size="sm" variant="outline" className="rounded-full px-4">
                  Sign In
                </Button>
              </Link>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={handleSignOut}
                className="rounded-full px-4"
              >
                Sign Out
              </Button>
            )}
          </nav>

          {/* Mobile actions */}
          <div className="flex items-center gap-2 md:hidden">
            {typeof creditsBalance === "number" ? (
              <Link href="/wallet" title="Open Treat Jar Wallet">
                <Badge variant="secondary" className="px-2.5 py-1 font-mono text-xs tabular-nums">
                  {creditsBalance} Cr
                </Badge>
              </Link>
            ) : null}
            <Button
              size="icon"
              variant="ghost"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((v) => !v)}
              className="relative h-10 w-10 rounded-xl"
            >
              <Menu
                className={cn(
                  "absolute h-5 w-5 transition-all duration-300",
                  menuOpen ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100",
                )}
                aria-hidden="true"
              />
              <X
                className={cn(
                  "absolute h-5 w-5 transition-all duration-300",
                  menuOpen ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0",
                )}
                aria-hidden="true"
              />
            </Button>
          </div>
        </div>

        {/* Mobile dropdown */}
        <div
          id="mobile-menu"
          className={cn(
            "grid overflow-hidden border-t bg-card transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:hidden",
            menuOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] border-transparent opacity-0",
          )}
        >
          <div className="min-h-0">
            <div className="flex flex-col gap-2 px-4 py-4">
              <Link
                href="/rewards"
                className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium hover:bg-muted"
              >
                Treat Shop
              </Link>
              {showModeration ? (
                <Link
                  href="/moderation"
                  className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium hover:bg-muted"
                >
                  <ShieldAlert className="h-4 w-4 text-rose-500" aria-hidden="true" />
                  Safety Moderation Queue
                </Link>
              ) : null}
              {!userDisplayName ? (
                <Link href="/auth/login" tabIndex={-1}>
                  <Button variant="outline" className="w-full rounded-xl">
                    Sign In
                  </Button>
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile primary"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4 items-end px-2">
          <MobileTab href="/" label="Quests" icon={LayoutGrid} active={isActive(pathname, "/")} />
          <MobileTab
            href="/leaderboard"
            label="Heroes"
            icon={Trophy}
            active={isActive(pathname, "/leaderboard")}
          />
          <li className="flex justify-center">
            <Link
              href="/quests/new"
              aria-label="Post Quest"
              className={cn(
                "-mt-5 mb-2 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow transition-transform duration-200 active:scale-90",
                isActive(pathname, "/quests/new") && "ring-4 ring-primary/20",
              )}
            >
              <PlusCircle className="h-6 w-6" aria-hidden="true" />
            </Link>
          </li>
          <MobileTab
            href="/profile"
            label="Profile"
            icon={UserCircle2}
            active={isActive(pathname, "/profile")}
          />
        </ul>
      </nav>
    </>
  );
}

function MobileTab({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Trophy;
  active: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors active:scale-95",
          active ? "text-primary" : "text-muted-foreground",
        )}
      >
        <span
          className={cn(
            "inline-flex h-8 w-12 items-center justify-center rounded-full transition-all duration-300",
            active ? "bg-primary/10" : "bg-transparent",
          )}
        >
          <Icon className={cn("h-5 w-5 transition-transform duration-300", active && "scale-110")} aria-hidden="true" />
        </span>
        {label}
      </Link>
    </li>
  );
}
