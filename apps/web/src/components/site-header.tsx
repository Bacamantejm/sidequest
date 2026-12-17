"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  LayoutGrid,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  ShieldAlert,
  Sparkles,
  Trophy,
  UserCircle2,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SideQuestIcon } from "@/components/ui/sidequest-icon";
import { UserAvatar } from "@/components/ui/user-avatar";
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
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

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
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const showModeration = Boolean(isModerator) || !isConfigured;

  const desktopNavItems: NavItem[] = [
    { href: "/", label: "Quest Board", icon: LayoutGrid },
    { href: "/rewards", label: "Treat Shop", icon: Sparkles },
    { href: "/leaderboard", label: "Neighbor Heroes", icon: Trophy, iconClass: "text-amber-500" },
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
            {desktopNavItems.map(({ href, label }) => {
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
                  className="ml-1 rounded-xl px-3 py-1.5 font-mono text-xs tabular-nums transition hover:bg-secondary/80"
                >
                  {creditsBalance} Credits
                </Badge>
              </Link>
            ) : null}

            <span className="mx-1.5 h-6 w-px bg-border" aria-hidden="true" />

            <Link href="/quests/new" tabIndex={-1}>
              <Button size="sm" className="gap-1.5 rounded-xl px-4">
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>Post Quest</span>
              </Button>
            </Link>

            {!userDisplayName ? (
              <Link href="/auth/login" tabIndex={-1}>
                <Button size="sm" variant="outline" className="rounded-xl px-4">
                  Sign In
                </Button>
              </Link>
            ) : (
              <div ref={accountRef} className="relative ml-1">
                <button
                  type="button"
                  onClick={() => setAccountOpen((v) => !v)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  aria-label="Account and settings menu"
                  title={userDisplayName}
                  className={cn(
                    "inline-flex h-10 items-center gap-1.5 rounded-xl border bg-background px-2 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-muted/60",
                    accountOpen && "border-primary/50 bg-muted/60",
                  )}
                >
                  <UserAvatar
                    name={userDisplayName}
                    className="h-7 w-7 rounded-lg text-[11px]"
                  />
                  <Settings className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-muted-foreground transition-transform duration-200",
                      accountOpen && "rotate-180 text-primary",
                    )}
                    aria-hidden="true"
                  />
                </button>

                {accountOpen ? (
                  <div
                    role="menu"
                    className="sq-drawer-in absolute right-0 z-50 mt-2 w-60 rounded-2xl border bg-card p-1.5 shadow-xl"
                  >
                    <div className="border-b px-3 py-2.5">
                      <p className="truncate text-sm font-bold text-foreground">{userDisplayName}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        {isCampusVerified ? (
                          <Badge variant="accent" className="px-1.5 py-0 text-[10px]">
                            Campus Verified
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Account &amp; Settings</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-0.5 py-1">
                      <Link
                        href="/profile"
                        role="menuitem"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        <UserCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Profile &amp; Settings</span>
                      </Link>
                      <Link
                        href="/wallet"
                        role="menuitem"
                        className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        <span className="flex items-center gap-2.5">
                          <Wallet className="h-4 w-4 text-amber-600" aria-hidden="true" />
                          <span>Treat Jar Wallet</span>
                        </span>
                        {typeof creditsBalance === "number" ? (
                          <span className="font-mono text-xs font-bold text-primary">
                            {creditsBalance}
                          </span>
                        ) : null}
                      </Link>
                      {showModeration ? (
                        <Link
                          href="/moderation"
                          role="menuitem"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                        >
                          <ShieldAlert className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                          <span>Moderation Queue</span>
                        </Link>
                      ) : null}
                    </div>

                    <div className="border-t pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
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
