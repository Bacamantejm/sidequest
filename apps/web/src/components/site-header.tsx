"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  ChevronDown,
  LayoutGrid,
  LogOut,
  MailOpen,
  Maximize2,
  Menu,
  MessageCircle,
  MoreHorizontal,
  PlusCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Trash2,
  Trophy,
  UserCircle2,
  Wallet,
  X,
} from "lucide-react";
import type { ShopItemId } from "@sidequest/shared";
import type { DemoChatThread, DemoNotification } from "@/lib/demo-notifications";
import type { SupportThread } from "@/lib/support-chat-store";
import { AVATAR_FRAME_WRAPPERS_SM } from "@/lib/frame-styles";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SideQuestIcon } from "@/components/ui/sidequest-icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserAvatar } from "@/components/ui/user-avatar";
import { createClient } from "@/lib/supabase/client";
import {
  FloatingMessengerDock,
  type FloatingChatWindowState,
} from "@/components/floating-messenger-dock";
import { cn } from "@/lib/utils";

interface SiteHeaderProps {
  isConfigured: boolean;
  userId?: string | null;
  userDisplayName?: string | null;
  creditsBalance?: number | null;
  isCampusVerified?: boolean;
  isModerator?: boolean;
  userRole?: string | null;
  equippedFrame?: ShopItemId | null;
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
  userId,
  userDisplayName,
  creditsBalance,
  isCampusVerified,
  isModerator,
  userRole,
  equippedFrame,
}: SiteHeaderProps) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [liveCredits, setLiveCredits] = useState<number | null | undefined>(creditsBalance);
  const [liveFrame, setLiveFrame] = useState<ShopItemId | null | undefined>(equippedFrame);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openPanel, setOpenPanel] = useState<"none" | "messages" | "notifications" | "account">(
    "none",
  );
  const [notifTab, setNotifTab] = useState<"all" | "unread">("all");
  const [msgTab, setMsgTab] = useState<"all" | "unread" | "archived">("all");
  const [msgSearch, setMsgSearch] = useState("");
  const [openChatMenu, setOpenChatMenu] = useState<{
    thread: SupportThread;
    top: number;
    right: number;
  } | null>(null);
  const [notifications, setNotifications] = useState<DemoNotification[]>([]);
  const [threads, setThreads] = useState<DemoChatThread[]>([]);
  const [supportThreads, setSupportThreads] = useState<SupportThread[]>([]);
  const [floatingChats, setFloatingChats] = useState<FloatingChatWindowState[]>([]);
  const [scrolled, setScrolled] = useState(false);
  const clusterRef = useRef<HTMLDivElement>(null);
  const messagesPopoverRef = useRef<HTMLDivElement>(null);

  const handleSignOut = async () => {
    try {
      window.sessionStorage.removeItem("sq_admin_tab_active");
    } catch {
      // ignore
    }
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
    setLiveCredits(creditsBalance);
  }, [creditsBalance]);

  useEffect(() => {
    setLiveFrame(equippedFrame);
  }, [equippedFrame]);

  useEffect(() => {
    const onWalletUpdated = (e: Event) => {
      const detail = (
        e as CustomEvent<{ balance?: number; equippedFrame?: ShopItemId | null }>
      ).detail;
      if (typeof detail?.balance === "number") setLiveCredits(detail.balance);
      if (detail && "equippedFrame" in detail) setLiveFrame(detail.equippedFrame ?? null);
    };
    window.addEventListener("sq:wallet-updated", onWalletUpdated);
    return () => window.removeEventListener("sq:wallet-updated", onWalletUpdated);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setOpenPanel("none");
  }, [pathname]);

  useEffect(() => {
    if (!userDisplayName) {
      setNotifications([]);
      setThreads([]);
      return;
    }
    let cancelled = false;
    const syncAlerts = () => {
      fetch("/api/notifications")
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            data: {
              notifications?: DemoNotification[];
              threads?: DemoChatThread[];
              supportThreads?: SupportThread[];
            } | null,
          ) => {
            if (!cancelled && data) {
              setNotifications(data.notifications ?? []);
              setThreads(data.threads ?? []);
              setSupportThreads(data.supportThreads ?? []);
            }
          },
        )
        .catch(() => {});
    };

    syncAlerts();

    const supabase = createClient();
    let pollTimer: number | null = null;
    const startFallbackPoll = () => {
      if (pollTimer !== null) return;
      pollTimer = window.setInterval(syncAlerts, 2500);
    };
    const stopFallbackPoll = () => {
      if (pollTimer === null) return;
      window.clearInterval(pollTimer);
      pollTimer = null;
    };

    if (!supabase) {
      startFallbackPoll();
      return () => {
        cancelled = true;
        stopFallbackPoll();
      };
    }

    const channel = supabase
      .channel("sq-live-alerts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications" },
        syncAlerts,
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "support_messages" },
        syncAlerts,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          stopFallbackPoll();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          startFallbackPoll();
        }
      });

    return () => {
      cancelled = true;
      stopFallbackPoll();
      void supabase.removeChannel(channel);
    };
  }, [userDisplayName, pathname]);

  useEffect(() => {
    if (openPanel === "none") return;
    const onPointerDown = (e: MouseEvent) => {
      if (clusterRef.current && !clusterRef.current.contains(e.target as Node)) {
        setOpenPanel("none");
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPanel("none");
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openPanel]);

  const postNotifAction = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      notifications?: DemoNotification[];
      threads?: DemoChatThread[];
      supportThreads?: SupportThread[];
    };
    if (data.notifications) setNotifications(data.notifications);
    if (data.threads) setThreads(data.threads);
    if (data.supportThreads) setSupportThreads(data.supportThreads);
  };

  const postSupportAction = async (
    action: "mark_read" | "mark_unread" | "toggle_mute" | "toggle_archive" | "delete_thread" | "send",
    threadId: string,
    content?: string,
  ) => {
    setOpenChatMenu(null);
    const res = await fetch("/api/support-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        content !== undefined
          ? threadId === "new-support-user"
            ? { action, content }
            : { action, threadId, content }
          : { action, threadId },
      ),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { threads?: SupportThread[]; activeThreadId?: string };
    if (data.threads) setSupportThreads(data.threads);
    if (threadId === "new-support-user" && data.activeThreadId) {
      setFloatingChats((prev) =>
        prev.map((w) =>
          w.threadId === "new-support-user" ? { ...w, threadId: data.activeThreadId! } : w,
        ),
      );
    }
  };

  const openFloatingChat = (threadId: string) => {
    setFloatingChats((prev) => {
      const existing = prev.find((w) => w.threadId === threadId);
      if (existing) {
        return prev.map((w) =>
          w.threadId === threadId ? { ...w, minimized: false } : w,
        );
      }
      const next = [...prev, { threadId, minimized: false }];
      return next.slice(-2);
    });
    setOpenChatMenu(null);
    setOpenPanel("none");
    if (threadId !== "new-support-user") {
      void postSupportAction("mark_read", threadId);
    }
  };

  const showModeration = Boolean(isModerator) || !isConfigured;
  const isSuperAdmin = userRole === "super_admin";
  const isAdmin = userRole === "super_admin" || userRole === "admin";

  // Auto sign-out Super Admin & Admin when their browser tab was closed (sessionStorage cleared)
  useEffect(() => {
    if (!isAdmin || pathname.startsWith("/auth")) return;
    let tabActive = false;
    try {
      tabActive = window.sessionStorage.getItem("sq_admin_tab_active") === "1";
    } catch {
      return;
    }
    if (tabActive) return;

    let cancelled = false;
    (async () => {
      await fetch("/api/demo-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "signout" }),
      }).catch(() => {});
      const supabase = createClient();
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
      if (!cancelled) {
        router.replace("/auth/login");
        router.refresh();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAdmin, pathname, router]);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const unreadSupportCount = supportThreads.filter((t) =>
    isAdmin ? t.unreadByAdmin : t.unreadByUser,
  ).length;
  const unreadThreadCount =
    threads.filter((t) => t.unread).length + unreadSupportCount;
  const visibleNotifs =
    notifTab === "unread" ? notifications.filter((n) => !n.read) : notifications;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const desktopNavItems: NavItem[] = [
    { href: "/", label: "Quest Board", icon: LayoutGrid },
    ...(!isAdmin ? [{ href: "/rewards", label: "Treat Shop", icon: Sparkles }] : []),
    ...(!isAdmin
      ? [{ href: "/leaderboard", label: "Neighbor Heroes", icon: Trophy, iconClass: "text-amber-500" }]
      : []),
    ...(isAdmin ? [{ href: "/admin", label: "Admin Console", icon: ShieldCheck }] : []),
  ];

  const hideChrome = pathname.startsWith("/auth");

  const openPanelFromMobileMenu = (panel: "messages" | "notifications" | "account") => {
    setMenuOpen(false);
    setOpenPanel(panel);
  };

  if (hideChrome) return null;

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 border-b bg-card/85 backdrop-blur-md transition-shadow duration-300",
          scrolled && "shadow-soft",
        )}
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:h-16 lg:gap-3">
          <Link
            href="/"
            className="group flex min-w-0 items-center gap-2 rounded-xl font-display text-base font-bold tracking-tight sm:gap-2.5 sm:text-lg"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-[-8deg] group-hover:scale-110 lg:h-9 lg:w-9">
              <SideQuestIcon className="h-8 w-8 lg:h-9 lg:w-9" aria-hidden="true" />
            </span>
            <span className="truncate">SideQuest</span>
            {!isConfigured ? (
              <Badge variant="secondary" className="ml-1 hidden font-sans lg:inline-flex">
                Preview
              </Badge>
            ) : null}
          </Link>

          {/* Desktop nav */}
          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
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

            {!isAdmin && typeof liveCredits === "number" ? (
              <Link href="/wallet" title="Open Treat Jar Wallet">
                <Badge
                  variant="secondary"
                  className="ml-1 rounded-xl px-3 py-1.5 font-mono text-xs tabular-nums transition hover:bg-secondary/80"
                >
                  {liveCredits} Credits
                </Badge>
              </Link>
            ) : null}

            {!isAdmin ? (
              <>
                <span className="mx-1.5 h-6 w-px bg-border" aria-hidden="true" />
                <Link href="/quests/new" tabIndex={-1}>
                  <Button size="sm" className="gap-1.5 rounded-xl px-4">
                    <PlusCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Post Quest</span>
                  </Button>
                </Link>
              </>
            ) : null}

            {!userDisplayName ? (
              <Link href="/auth/login" tabIndex={-1}>
                <Button size="sm" variant="outline" className="rounded-xl px-4">
                  Sign In
                </Button>
              </Link>
            ) : null}
          </nav>

          {/* Right-side Facebook-style cluster (Messages, Notifications, Avatar+Chevron) + Mobile controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {!userDisplayName ? (
              <Link href="/auth/login" tabIndex={-1} className="lg:hidden">
                <Button size="sm" variant="outline" className="h-9 rounded-full px-3.5 text-xs">
                  Sign In
                </Button>
              </Link>
            ) : null}
            <ThemeToggle />
            {!isAdmin && typeof liveCredits === "number" ? (
              <Link
                href="/wallet"
                title="Open Treat Jar Wallet"
                className="hidden sm:inline-flex lg:hidden"
              >
                <Badge variant="secondary" className="px-2.5 py-1 font-mono text-xs tabular-nums">
                  {liveCredits} Cr
                </Badge>
              </Link>
            ) : null}

            {userDisplayName ? (
              <div ref={clusterRef} className="relative flex items-center gap-2">
                {/* 1. Messages / Safe Talk Box */}
                <button
                  type="button"
                  onClick={() => setOpenPanel((p) => (p === "messages" ? "none" : "messages"))}
                  aria-expanded={openPanel === "messages"}
                  aria-label="Safe Talk Box messages"
                  title="Messages"
                  className={cn(
                    "relative hidden h-10 w-10 items-center justify-center rounded-full transition-colors sm:inline-flex",
                    openPanel === "messages"
                      ? "bg-primary/15 text-primary"
                      : "bg-muted/80 text-foreground hover:bg-muted",
                  )}
                >
                  <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
                  {unreadThreadCount > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white shadow-sm">
                      {unreadThreadCount}
                    </span>
                  ) : null}
                </button>

                {/* 2. Notifications Bell */}
                <button
                  type="button"
                  onClick={() =>
                    setOpenPanel((p) => (p === "notifications" ? "none" : "notifications"))
                  }
                  aria-expanded={openPanel === "notifications"}
                  aria-label="Notifications"
                  title="Notifications"
                  className={cn(
                    "relative hidden h-10 w-10 items-center justify-center rounded-full transition-colors sm:inline-flex",
                    openPanel === "notifications"
                      ? "bg-primary/15 text-primary"
                      : "bg-muted/80 text-foreground hover:bg-muted",
                  )}
                >
                  <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                  {unreadNotifCount > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white shadow-sm">
                      {unreadNotifCount}
                    </span>
                  ) : null}
                </button>

                {/* 3. Avatar Circle with tiny bottom-right chevron */}
                <button
                  type="button"
                  onClick={() => setOpenPanel((p) => (p === "account" ? "none" : "account"))}
                  aria-expanded={openPanel === "account"}
                  aria-haspopup="menu"
                  aria-label="Account and settings menu"
                  title={userDisplayName}
                  className="relative hidden h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
                >
                  <div
                    className={cn(
                      "rounded-full",
                      liveFrame ? AVATAR_FRAME_WRAPPERS_SM[liveFrame] : "",
                    )}
                  >
                    <UserAvatar
                      name={userDisplayName}
                      className={cn(
                        "h-10 w-10 rounded-full border bg-card text-xs text-foreground",
                        liveFrame
                          ? "border-card"
                          : openPanel === "account"
                            ? "border-primary ring-2 ring-primary/20"
                            : "border-border",
                      )}
                    />
                  </div>
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm"
                  >
                    <ChevronDown className="h-2.5 w-2.5" />
                  </span>
                </button>

                {/* Messages Popover (Messenger-style with Search + Expand) */}
                {openPanel === "messages" ? (
                  <div
                    ref={messagesPopoverRef}
                    className="sq-drawer-in fixed inset-x-3 top-[3.75rem] z-50 max-h-[calc(100dvh-9.5rem)] overflow-y-auto rounded-2xl border bg-card p-3.5 shadow-elevated sm:inset-x-auto sm:right-4 sm:w-[360px] lg:absolute lg:right-0 lg:top-12 lg:max-h-[calc(100dvh-5.5rem)] lg:w-[380px]"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5">
                      <h3 className="text-lg font-bold tracking-tight">Chats</h3>
                      <div className="flex items-center gap-1">
                        <Link
                          href="/support"
                          onClick={() => setOpenPanel("none")}
                          title="Expand full Support Inbox"
                          aria-label="Expand full Support Inbox"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <Maximize2 className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        {isAdmin ? (
                          <Link
                            href="/support?new=1"
                            onClick={() => setOpenPanel("none")}
                            title="New message to user"
                            aria-label="New message to user"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <SquarePen className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        ) : null}
                      </div>
                    </div>

                    <div className="relative mb-2.5">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={msgSearch}
                        onChange={(e) => setMsgSearch(e.target.value)}
                        placeholder="Search chats or users..."
                        aria-label="Search chats"
                        className="h-9 w-full rounded-full border border-input bg-muted/50 pl-8 pr-3 text-xs outline-none transition-colors focus:border-primary/50 focus:bg-background"
                      />
                    </div>

                    <div className="mb-2 flex gap-1.5">
                      {(["all", "unread", "archived"] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setMsgTab(tab)}
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors",
                            msgTab === tab
                              ? "bg-primary/15 text-primary"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>

                    <div className="flex max-h-[min(380px,50dvh)] min-h-[96px] flex-col gap-1 overflow-y-auto pr-0.5">
                      {(() => {
                        const q = msgSearch.trim().toLowerCase();
                        const filteredSupport = supportThreads.filter((st) => {
                          const isArchived = Boolean(st.archived);
                          if (msgTab === "archived" && !isArchived) return false;
                          if (msgTab !== "archived" && isArchived) return false;
                          const unread = isAdmin ? st.unreadByAdmin : st.unreadByUser;
                          if (msgTab === "unread" && !unread) return false;
                          if (q) {
                            const last = st.messages[st.messages.length - 1]?.content ?? "";
                            const hay = `${st.userName} ${st.userUsername} ${st.subject} ${last}`.toLowerCase();
                            if (!hay.includes(q)) return false;
                          }
                          return true;
                        });
                        const filteredQuestThreads = !isAdmin
                          ? threads.filter((t) => {
                              if (msgTab === "archived") return false;
                              if (msgTab === "unread" && !t.unread) return false;
                              if (q) {
                                const hay = `${t.peerName} ${t.questTitle} ${t.lastMessage}`.toLowerCase();
                                if (!hay.includes(q)) return false;
                              }
                              return true;
                            })
                          : [];

                        if (filteredSupport.length === 0 && filteredQuestThreads.length === 0) {
                          return (
                            <p className="py-6 text-center text-xs text-muted-foreground">
                              {q ? "No matching chats found." : "No messages in this view."}
                            </p>
                          );
                        }

                        return (
                          <>
                            {filteredSupport.map((st) => {
                              const unread = isAdmin ? st.unreadByAdmin : st.unreadByUser;
                              const last = st.messages[st.messages.length - 1];
                              const chatMenuOpen = openChatMenu?.thread.id === st.id;
                              return (
                                <div
                                  key={st.id}
                                  className={cn(
                                    "group relative flex flex-col rounded-xl p-2.5 transition-colors hover:bg-muted/70",
                                    unread && "bg-primary/5",
                                  )}
                                >
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => openFloatingChat(st.id)}
                                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                                    >
                                      <UserAvatar
                                        name={isAdmin ? st.userName : "Admin Support"}
                                        className="h-10 w-10 shrink-0 rounded-full text-xs"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="flex items-center gap-1 truncate text-xs font-bold text-foreground">
                                            <span className="truncate">
                                              {isAdmin ? st.userName : "SideQuest Admin Support"}
                                            </span>
                                            {st.muted ? (
                                              <BellOff
                                                className="h-3 w-3 shrink-0 text-muted-foreground"
                                                aria-hidden="true"
                                              />
                                            ) : null}
                                          </span>
                                          {unread ? (
                                            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                                          ) : null}
                                        </div>
                                        <p className="truncate text-xs text-muted-foreground">
                                          {last ? last.content : "Start chatting..."}
                                        </p>
                                      </div>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenChatMenu(
                                          chatMenuOpen ? null : { thread: st, top: 0, right: 0 },
                                        );
                                      }}
                                      aria-label={`Chat options for ${st.userName}`}
                                      aria-expanded={chatMenuOpen}
                                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                                    >
                                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                  </div>

                                  {/* Inline row actions (no stacked floating menu over popover) */}
                                  {chatMenuOpen ? (
                                    <div className="mt-2 flex flex-wrap gap-1 border-t border-border/60 pt-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void postSupportAction(
                                            unread ? "mark_read" : "mark_unread",
                                            st.id,
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-1 text-[11px] font-medium hover:bg-muted"
                                      >
                                        <MailOpen className="h-3 w-3" aria-hidden="true" />
                                        <span>{unread ? "Mark read" : "Unread"}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void postSupportAction("toggle_mute", st.id)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-1 text-[11px] font-medium hover:bg-muted"
                                      >
                                        {st.muted ? (
                                          <Bell className="h-3 w-3" aria-hidden="true" />
                                        ) : (
                                          <BellOff className="h-3 w-3" aria-hidden="true" />
                                        )}
                                        <span>{st.muted ? "Unmute" : "Mute"}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void postSupportAction("toggle_archive", st.id)
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-1 text-[11px] font-medium hover:bg-muted"
                                      >
                                        <Archive className="h-3 w-3" aria-hidden="true" />
                                        <span>{st.archived ? "Unarchive" : "Archive"}</span>
                                      </button>
                                      <Link
                                        href={`/support?thread=${st.id}`}
                                        onClick={() => {
                                          setOpenChatMenu(null);
                                          setOpenPanel("none");
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-1 text-[11px] font-medium hover:bg-muted"
                                      >
                                        <Maximize2 className="h-3 w-3" aria-hidden="true" />
                                        <span>Open</span>
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void postSupportAction("delete_thread", st.id)
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg bg-destructive/10 px-2 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/15"
                                      >
                                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                                        <span>Delete</span>
                                      </button>
                                    </div>
                                  ) : null}
                                </div>
                              );
                            })}

                            {filteredQuestThreads.map((thread) => (
                              <Link
                                key={thread.id}
                                href={`/quests/${thread.questId}`}
                                onClick={() => setOpenPanel("none")}
                                className={cn(
                                  "flex items-center gap-2.5 rounded-xl p-2 transition-colors hover:bg-muted/70",
                                  thread.unread && "bg-primary/5",
                                )}
                              >
                                <UserAvatar
                                  name={thread.peerName}
                                  className="h-10 w-10 shrink-0 rounded-full text-xs"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="truncate text-xs font-bold text-foreground">
                                      {thread.peerName}
                                    </span>
                                    {thread.unread ? (
                                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                                    ) : null}
                                  </div>
                                  <p className="truncate text-xs text-muted-foreground">
                                    {thread.lastMessage}
                                  </p>
                                </div>
                              </Link>
                            ))}
                          </>
                        );
                      })()}
                    </div>

                    <div className="mt-2 border-t pt-2.5 text-center">
                      {isAdmin ? (
                        <Link
                          href="/support"
                          onClick={() => {
                            setOpenChatMenu(null);
                            setOpenPanel("none");
                          }}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          See all in Support Inbox
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            openFloatingChat(supportThreads[0]?.id ?? "new-support-user")
                          }
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          Message Admin Support
                        </button>
                      )}
                    </div>

                    {/* Inline chat actions replace floating sub-menu */}
                  </div>
                ) : null}

                {/* Notifications Popover */}
                {openPanel === "notifications" ? (
                  <div className="sq-drawer-in fixed inset-x-3 top-[3.75rem] z-50 max-h-[calc(100dvh-9.5rem)] overflow-y-auto rounded-2xl border bg-card p-3 shadow-elevated sm:inset-x-auto sm:right-4 sm:w-[360px] lg:absolute lg:right-0 lg:top-12 lg:max-h-[calc(100dvh-5.5rem)] lg:w-96">
                    <div className="flex items-center justify-between gap-2 border-b pb-2.5">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold">Notifications</h3>
                        {unreadNotifCount > 0 ? (
                          <span className="rounded-full bg-red-600/10 px-2 py-0.5 font-mono text-[11px] font-bold text-red-600">
                            {unreadNotifCount} new
                          </span>
                        ) : null}
                      </div>
                      {unreadNotifCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => void postNotifAction({ action: "mark_all_read" })}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10"
                        >
                          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Mark all read
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-2 flex gap-1.5">
                      {(["all", "unread"] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setNotifTab(tab)}
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors",
                            notifTab === tab
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>

                    <div className="mt-2.5 flex max-h-96 flex-col gap-2 overflow-y-auto">
                      {visibleNotifs.length === 0 ? (
                        <p className="py-8 text-center text-xs text-muted-foreground">
                          You&apos;re all caught up!
                        </p>
                      ) : (
                        visibleNotifs.map((n) => (
                          <div
                            key={n.id}
                            onClick={
                              n.kind === "registration_approval"
                                ? () => {
                                    setOpenPanel("none");
                                    router.push("/admin");
                                  }
                                : undefined
                            }
                            className={cn(
                              "rounded-xl border p-3 transition-colors",
                              n.kind === "registration_approval" &&
                                "cursor-pointer hover:border-primary/40",
                              !n.read ? "border-primary/25 bg-primary/5" : "bg-background",
                            )}
                          >
                            <div className="flex items-start gap-2.5">
                              <UserAvatar
                                name={n.actorName}
                                className="h-9 w-9 shrink-0 text-xs"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs font-bold text-foreground">
                                    {n.actorName}{" "}
                                    <span className="font-normal text-muted-foreground">
                                      • {n.title}
                                    </span>
                                  </p>
                                  {!n.read ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void postNotifAction({
                                          action: "mark_read",
                                          notificationId: n.id,
                                        })
                                      }
                                      title="Mark as read"
                                      className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary"
                                    />
                                  ) : null}
                                </div>

                                {n.offerSummary ? (
                                  <span className="mt-1 inline-block rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-secondary-foreground">
                                    {n.offerSummary}
                                  </span>
                                ) : null}

                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                  {n.body}
                                </p>

                                {isAdmin && n.kind === "registration_approval" && n.targetUserId ? (
                                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void postNotifAction({
                                          action: "respond_approval",
                                          targetUserId: n.targetUserId,
                                          decision: "approved",
                                        });
                                      }}
                                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
                                    >
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void postNotifAction({
                                          action: "respond_approval",
                                          targetUserId: n.targetUserId,
                                          decision: "rejected",
                                        });
                                      }}
                                      className="inline-flex h-7 items-center rounded-lg border bg-card px-2.5 text-[11px] font-semibold text-destructive hover:bg-destructive/10"
                                    >
                                      Reject
                                    </button>
                                    <Link
                                      href="/admin"
                                      onClick={() => setOpenPanel("none")}
                                      className="ml-auto text-[11px] font-semibold text-primary hover:underline"
                                    >
                                      Admin Queue →
                                    </Link>
                                  </div>
                                ) : n.connectStatus === "pending" ? (
                                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void postNotifAction({
                                          action: "respond_connect",
                                          notificationId: n.id,
                                          decision: "accepted",
                                        })
                                      }
                                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
                                    >
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      Accept &amp; Connect
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void postNotifAction({
                                          action: "respond_connect",
                                          notificationId: n.id,
                                          decision: "declined",
                                        })
                                      }
                                      className="inline-flex h-7 items-center rounded-lg border bg-card px-2.5 text-[11px] font-semibold text-muted-foreground hover:bg-muted"
                                    >
                                      Decline
                                    </button>
                                    {n.questId ? (
                                      <Link
                                        href={`/quests/${n.questId}`}
                                        onClick={() => setOpenPanel("none")}
                                        className="ml-auto text-[11px] font-semibold text-primary hover:underline"
                                      >
                                        View Quest →
                                      </Link>
                                    ) : null}
                                  </div>
                                ) : n.connectStatus === "accepted" ? (
                                  <div className="mt-2 flex items-center justify-between text-[11px]">
                                    <span className="font-semibold text-emerald-600">
                                      Connected in Safe Talk Box!
                                    </span>
                                    {n.questId ? (
                                      <Link
                                        href={`/quests/${n.questId}`}
                                        onClick={() => setOpenPanel("none")}
                                        className="font-semibold text-primary hover:underline"
                                      >
                                        Open Chat →
                                      </Link>
                                    ) : null}
                                  </div>
                                ) : n.connectStatus === "declined" ? (
                                  <p className="mt-1.5 text-[11px] font-medium text-muted-foreground">
                                    Request declined
                                  </p>
                                ) : n.questId ? (
                                  <Link
                                    href={`/quests/${n.questId}`}
                                    onClick={() => {
                                      if (!n.read) {
                                        void postNotifAction({
                                          action: "mark_read",
                                          notificationId: n.id,
                                        });
                                      }
                                      setOpenPanel("none");
                                    }}
                                    className="mt-1.5 inline-block text-[11px] font-semibold text-primary hover:underline"
                                  >
                                    View Quest →
                                  </Link>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ) : null}

                {/* Account & Settings Popover */}
                {openPanel === "account" ? (
                  <div
                    role="menu"
                    className="sq-drawer-in fixed inset-x-3 top-[3.75rem] z-50 max-h-[calc(100dvh-9.5rem)] overflow-y-auto rounded-2xl border bg-card p-1.5 shadow-elevated sm:inset-x-auto sm:right-4 sm:w-64 lg:absolute lg:right-0 lg:top-12 lg:max-h-[calc(100dvh-5.5rem)] lg:w-60"
                  >
                    <div className="border-b px-3 py-2.5">
                      <p className="truncate text-sm font-bold text-foreground">{userDisplayName}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        {isCampusVerified ? (
                          <Badge variant="accent" className="px-1.5 py-0 text-[10px]">
                            Campus Verified
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            Account &amp; Settings
                          </span>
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
                          <span>{isAdmin ? "Platform Transactions" : "Treat Jar Wallet"}</span>
                        </span>
                        {!isAdmin && typeof liveCredits === "number" ? (
                          <span className="font-mono text-xs font-bold text-primary">
                            {liveCredits}
                          </span>
                        ) : null}
                      </Link>
                      {isAdmin ? (
                        <Link
                          href="/admin"
                          role="menuitem"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
                        >
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          <span>{isSuperAdmin ? "Super Admin Console" : "Admin Console"}</span>
                        </Link>
                      ) : null}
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
            ) : null}

            <Button
              size="icon"
              variant="ghost"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((v) => !v)}
              className="relative h-10 w-10 rounded-xl lg:hidden"
            >
              {!menuOpen && userDisplayName && unreadThreadCount + unreadNotifCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-600 ring-2 ring-card sm:hidden"
                />
              ) : null}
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
            "grid max-h-[calc(100dvh-4rem)] overflow-hidden border-t bg-card transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden",
            menuOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] border-transparent opacity-0",
          )}
        >
          <div className="min-h-0 overflow-y-auto">
            <div className="flex flex-col gap-2 px-4 py-4">
              {userDisplayName ? (
                <div className="flex flex-col gap-2.5 rounded-2xl border bg-muted/30 p-3 sm:hidden">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <UserAvatar
                      name={userDisplayName}
                      className="h-10 w-10 shrink-0 rounded-full border text-xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-foreground">{userDisplayName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {!isAdmin && typeof liveCredits === "number"
                          ? `${liveCredits} Credits`
                          : isSuperAdmin
                            ? "Super Admin"
                            : isAdmin
                              ? "Admin"
                              : "SideQuest member"}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => openPanelFromMobileMenu("messages")}
                      aria-label={`Messages${unreadThreadCount > 0 ? ` (${unreadThreadCount} unread)` : ""}`}
                      className="relative flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border bg-card px-2 py-2 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted/70"
                    >
                      <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Messages</span>
                      {unreadThreadCount > 0 ? (
                        <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[9px] font-bold text-white">
                          {unreadThreadCount}
                        </span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      onClick={() => openPanelFromMobileMenu("notifications")}
                      aria-label={`Notifications${unreadNotifCount > 0 ? ` (${unreadNotifCount} unread)` : ""}`}
                      className="relative flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border bg-card px-2 py-2 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted/70"
                    >
                      <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Alerts</span>
                      {unreadNotifCount > 0 ? (
                        <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[9px] font-bold text-white">
                          {unreadNotifCount}
                        </span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      onClick={() => openPanelFromMobileMenu("account")}
                      aria-label="Account and settings menu"
                      className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border bg-card px-2 py-2 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted/70"
                    >
                      <UserCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Account</span>
                    </button>
                  </div>
                </div>
              ) : null}
              {!isAdmin ? (
                <>
                  <Link
                    href="/wallet"
                    className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
                  >
                    <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>Treat Jar Wallet</span>
                  </Link>
                  <Link
                    href="/rewards"
                    className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
                  >
                    <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>Treat Shop</span>
                  </Link>
                  <Link
                    href="/support"
                    className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
                  >
                    <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>Support Chat</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/admin"
                    className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold text-primary hover:bg-primary/10"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    {isSuperAdmin ? "Super Admin Console" : "Admin Console"}
                  </Link>
                  <Link
                    href="/wallet"
                    className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium hover:bg-muted"
                  >
                    <Wallet className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    Platform Transactions
                  </Link>
                </>
              )}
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

      {/* Mobile bottom tab bar (symmetrical 5-slot dock with centered primary FAB) */}
      <nav
        aria-label="Mobile primary"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/95 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5 items-end px-1.5">
          <MobileTab href="/" label="Quests" icon={LayoutGrid} active={isActive(pathname, "/")} />
          {isAdmin ? (
            <MobileTab
              href="/moderation"
              label="Queue"
              icon={ShieldAlert}
              active={isActive(pathname, "/moderation")}
            />
          ) : (
            <MobileTab
              href="/rewards"
              label="Shop"
              icon={Sparkles}
              active={isActive(pathname, "/rewards")}
            />
          )}
          <li className="flex flex-col items-center">
            {isAdmin ? (
              <Link
                href="/admin"
                aria-label={isSuperAdmin ? "Super Admin Console" : "Admin Console"}
                className={cn(
                  "-mt-5 mb-2 inline-flex h-13 w-13 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow ring-4 ring-background transition-transform duration-150 active:scale-90",
                  isActive(pathname, "/admin") && "ring-primary/25",
                )}
                style={{ height: "3.25rem", width: "3.25rem" }}
              >
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href="/quests/new"
                aria-label="Post Quest"
                className={cn(
                  "-mt-5 mb-2 inline-flex items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow ring-4 ring-background transition-transform duration-150 active:scale-90",
                  isActive(pathname, "/quests/new") && "ring-primary/25",
                )}
                style={{ height: "3.25rem", width: "3.25rem" }}
              >
                <PlusCircle className="h-6 w-6" aria-hidden="true" />
              </Link>
            )}
          </li>
          {isAdmin ? (
            <MobileTab
              href="/support"
              label="Inbox"
              icon={MessageCircle}
              active={isActive(pathname, "/support")}
            />
          ) : (
            <MobileTab
              href="/leaderboard"
              label="Heroes"
              icon={Trophy}
              active={isActive(pathname, "/leaderboard")}
            />
          )}
          <MobileTab
            href="/profile"
            label="Profile"
            icon={UserCircle2}
            active={isActive(pathname, "/profile")}
          />
        </ul>
      </nav>

      <FloatingMessengerDock
        openChats={floatingChats}
        threads={supportThreads}
        isAdmin={isAdmin}
        currentUserId={userId}
        onToggleMinimize={(threadId) =>
          setFloatingChats((prev) =>
            prev.map((w) =>
              w.threadId === threadId ? { ...w, minimized: !w.minimized } : w,
            ),
          )
        }
        onClose={(threadId) =>
          setFloatingChats((prev) => prev.filter((w) => w.threadId !== threadId))
        }
        onSendMessage={async (threadId, content) => {
          await postSupportAction("send", threadId, content);
        }}
        onThreadAction={async (action, threadId) => {
          await postSupportAction(action, threadId);
        }}
      />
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
          "flex min-h-[52px] flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition-colors active:scale-95",
          active ? "text-primary" : "text-muted-foreground",
        )}
      >
        <span
          className={cn(
            "inline-flex h-7 w-11 items-center justify-center rounded-full transition-colors duration-200",
            active ? "bg-primary/15" : "bg-transparent",
          )}
        >
          <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
        </span>
        <span className="leading-none">{label}</span>
      </Link>
    </li>
  );
}
