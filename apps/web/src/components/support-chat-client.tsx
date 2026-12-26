"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  Bell,
  BellOff,
  CheckCircle2,
  MailOpen,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCircle2,
} from "lucide-react";
import { isAdminRole, type DemoUser } from "@/lib/demo-auth";
import type { AdminUserRecord } from "@/lib/demo-store";
import type { SupportThread } from "@/lib/support-chat-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CustomSelect } from "@/components/ui/custom-select";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

interface SupportChatClientProps {
  actor: DemoUser;
  initialThreads: SupportThread[];
  directory: AdminUserRecord[];
}

export function SupportChatClient({
  actor,
  initialThreads,
  directory,
}: SupportChatClientProps) {
  const actorIsAdmin = isAdminRole(actor.role);
  const [threads, setThreads] = React.useState<SupportThread[]>(initialThreads);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [tab, setTab] = React.useState<"all" | "unread" | "archived">("all");
  const [openMenu, setOpenMenu] = React.useState<{
    thread: SupportThread;
    top: number;
    right: number;
  } | null>(null);
  const listCardRef = React.useRef<HTMLDivElement>(null);
  const conversationRef = React.useRef<HTMLDivElement>(null);
  const [draft, setDraft] = React.useState("");
  const [newTargetUserId, setNewTargetUserId] = React.useState<string>(directory[0]?.id ?? "");
  const [startingNew, setStartingNew] = React.useState(false);
  const [sending, setSending] = React.useState(false);

  const selectedThread = threads.find((t) => t.id === selectedId) ?? null;

  React.useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  const runThreadAction = async (
    action: "mark_read" | "mark_unread" | "toggle_mute" | "toggle_archive" | "delete_thread",
    threadId: string,
  ) => {
    setOpenMenu(null);
    const res = await fetch("/api/support-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, threadId }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { threads?: SupportThread[] };
    if (data.threads) setThreads(data.threads);
    if (action === "delete_thread" && selectedId === threadId) {
      setSelectedId(null);
    }
  };

  const filteredThreads = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      const isArchived = Boolean(t.archived);
      if (tab === "archived" && !isArchived) return false;
      if (tab !== "archived" && isArchived) return false;
      const unread = actorIsAdmin ? t.unreadByAdmin : t.unreadByUser;
      if (tab === "unread" && !unread) return false;
      if (q) {
        const last = t.messages[t.messages.length - 1]?.content ?? "";
        const hay = `${t.userName} ${t.userUsername} ${t.userEmail} ${t.subject} ${last}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [threads, search, tab, actorIsAdmin]);

  // Read optional ?thread= or ?new=1 query param on mount
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tid = params.get("thread");
    const isNew = params.get("new") === "1";
    if (isNew && actorIsAdmin) {
      setStartingNew(true);
    } else if (tid && threads.some((t) => t.id === tid)) {
      setSelectedId(tid);
    }
  }, [threads, actorIsAdmin]);

  // Poll every 5 seconds for real-time two-way updates
  React.useEffect(() => {
    const id = window.setInterval(async () => {
      try {
        const res = await fetch("/api/support-chat", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { threads?: SupportThread[] };
        if (data.threads) setThreads(data.threads);
      } catch {
        // ignore transient poll errors
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  const markRead = React.useCallback(async (threadId: string) => {
    const res = await fetch("/api/support-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_read", threadId }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { threads?: SupportThread[] };
    if (data.threads) setThreads(data.threads);
  }, []);

  React.useEffect(() => {
    const refreshThreads = async () => {
      try {
        const res = await fetch("/api/support-chat", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { threads?: SupportThread[] };
        if (data.threads) setThreads(data.threads);
      } catch {
        // ignore transient errors
      }
    };
    const timer = window.setInterval(refreshThreads, 2500);
    return () => window.clearInterval(timer);
  }, []);

  // When an admin selects a thread (or arrives via ?thread=) on a stacked mobile layout,
  // bring the conversation pane into view so it doesn't sit below the thread list.
  React.useEffect(() => {
    if (!actorIsAdmin || !selectedId) return;
    if (typeof window === "undefined" || window.matchMedia("(min-width: 1024px)").matches) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const raf = window.requestAnimationFrame(() => {
      conversationRef.current?.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [selectedId, actorIsAdmin]);

  React.useEffect(() => {
    if (!actorIsAdmin || !startingNew) return;
    if (typeof window === "undefined" || window.matchMedia("(min-width: 1024px)").matches) return;
    const raf = window.requestAnimationFrame(() => {
      conversationRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [startingNew, actorIsAdmin]);

  React.useEffect(() => {
    if (!selectedThread) return;
    const isUnread = actorIsAdmin ? selectedThread.unreadByAdmin : selectedThread.unreadByUser;
    if (isUnread) {
      void markRead(selectedThread.id);
    }
  }, [selectedThread, actorIsAdmin, markRead]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    try {
      const payload = startingNew
        ? {
            action: "send",
            targetUserId: newTargetUserId,
            subject: "Direct Admin Support",
            content: draft,
          }
        : {
            action: "send",
            threadId: selectedThread?.id,
            content: draft,
          };

      const res = await fetch("/api/support-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        threads?: SupportThread[];
        activeThreadId?: string;
      };
      if (data.threads) setThreads(data.threads);
      if (data.activeThreadId) {
        setSelectedId(data.activeThreadId);
        setStartingNew(false);
      }
      setDraft("");
    } finally {
      setSending(false);
    }
  };

  const toggleStatus = async (thread: SupportThread) => {
    const nextStatus = thread.status === "open" ? "resolved" : "open";
    const res = await fetch("/api/support-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_status", threadId: thread.id, status: nextStatus }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { threads?: SupportThread[] };
    if (data.threads) setThreads(data.threads);
  };

  return (
    <div
      className={
        actorIsAdmin
          ? "grid grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)]"
          : "mx-auto w-full max-w-2xl"
      }
    >
      {/* Left Thread List (Admins only — on mobile hides when a chat or composer is active) */}
      {actorIsAdmin ? (
      <div
        ref={listCardRef}
        className={cn("relative", (selectedThread || startingNew) && "hidden lg:block")}
      >
      <Card className="flex flex-col">
        <div className="flex flex-col gap-2.5 border-b p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Chats</h2>
              <p className="text-[11px] text-muted-foreground">
                {threads.length} {threads.length === 1 ? "conversation" : "conversations"}
              </p>
            </div>
            {actorIsAdmin && directory.length > 0 ? (
              <Button
                size="sm"
                variant={startingNew ? "default" : "outline"}
                onClick={() => setStartingNew((v) => !v)}
                className="h-8 shrink-0 gap-1 rounded-xl px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New</span>
              </Button>
            ) : null}
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user name, @username, message..."
              className="h-9 rounded-full bg-muted/40 pl-8 pr-3 text-xs"
            />
          </div>

          <div className="flex gap-1.5">
            {(["all", "unread", "archived"] as const).map((tKey) => (
              <button
                key={tKey}
                type="button"
                onClick={() => setTab(tKey)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors",
                  tab === tKey
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {tKey}
              </button>
            ))}
          </div>
        </div>

        <div className="flex max-h-[460px] flex-col divide-y overflow-y-auto">
          {filteredThreads.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">
              {search.trim()
                ? "No matching conversations found."
                : tab === "archived"
                  ? "No archived chats."
                  : "No messages yet. Select or start a conversation!"}
            </p>
          ) : (
            filteredThreads.map((t) => {
              const unread = actorIsAdmin ? t.unreadByAdmin : t.unreadByUser;
              const lastMsg = t.messages[t.messages.length - 1];
              const isSelected = !startingNew && selectedId === t.id;
              const menuOpen = openMenu?.thread.id === t.id;
              return (
                <div
                  key={t.id}
                  className={cn(
                    "group relative flex items-start gap-2 p-3 transition-colors hover:bg-muted/60",
                    isSelected && "bg-primary/5",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setStartingNew(false);
                      setSelectedId(t.id);
                    }}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <UserAvatar name={t.userName} className="h-9 w-9 shrink-0 text-xs" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 truncate text-xs font-bold text-foreground">
                          <span className="truncate">
                            {actorIsAdmin ? t.userName : "SideQuest Admin Support"}
                          </span>
                          {t.muted ? (
                            <BellOff className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                          ) : null}
                        </span>
                        {unread ? (
                          <span className="rounded-full bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                            NEW
                          </span>
                        ) : (
                          <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                            {t.status}
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-[11px] font-medium text-primary">
                        {actorIsAdmin ? `@${t.userUsername} • ${t.subject}` : t.subject}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {lastMsg ? lastMsg.content : "No messages yet"}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (menuOpen) {
                        setOpenMenu(null);
                        return;
                      }
                      const rect = e.currentTarget.getBoundingClientRect();
                      const cardRect = listCardRef.current?.getBoundingClientRect();
                      if (cardRect) {
                        const top = rect.bottom - cardRect.top + 8;
                        const right = Math.max(8, cardRect.right - rect.right);
                        setOpenMenu({ thread: t, top, right });
                      }
                    }}
                    aria-label={`Chat options for ${t.userName}`}
                    aria-expanded={menuOpen}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {openMenu ? (
          <div
            role="menu"
            style={{ top: openMenu.top, right: openMenu.right }}
            onClick={(e) => e.stopPropagation()}
            className="sq-drawer-in absolute z-[70] w-56 rounded-2xl border bg-card p-1.5 shadow-elevated"
          >
            <span
              aria-hidden="true"
              className="absolute -top-1.5 right-3 h-3 w-3 rotate-45 border-l border-t bg-card"
            />
            {(() => {
              const t = openMenu.thread;
              const unread = actorIsAdmin ? t.unreadByAdmin : t.unreadByUser;
              return (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      void runThreadAction(unread ? "mark_read" : "mark_unread", t.id)
                    }
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium hover:bg-muted"
                  >
                    <MailOpen className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>{unread ? "Mark as read" : "Mark as unread"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void runThreadAction("toggle_mute", t.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium hover:bg-muted"
                  >
                    {t.muted ? (
                      <Bell className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    )}
                    <span>{t.muted ? "Unmute notifications" : "Mute notifications"}</span>
                  </button>
                  <Link
                    href={actorIsAdmin ? "/admin" : "/profile"}
                    role="menuitem"
                    onClick={() => setOpenMenu(null)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium hover:bg-muted"
                  >
                    <UserCircle2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>View profile</span>
                  </Link>
                  <div className="my-1 border-t" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void runThreadAction("toggle_archive", t.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium hover:bg-muted"
                  >
                    <Archive className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>{t.archived ? "Unarchive chat" : "Archive chat"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void runThreadAction("delete_thread", t.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete chat</span>
                  </button>
                </>
              );
            })()}
          </div>
        ) : null}
      </Card>
      </div>
      ) : null}

      {/* Right Conversation Pane */}
      <Card
        ref={conversationRef}
        className={cn(
          "flex h-[calc(100dvh-15rem)] min-h-[420px] min-w-0 scroll-mt-20 flex-col overflow-hidden lg:h-[min(72dvh,640px)]",
          actorIsAdmin && !selectedThread && !startingNew && "hidden lg:flex",
        )}
      >
        {startingNew && actorIsAdmin ? (
          <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 border-b pb-3">
                <button
                  type="button"
                  onClick={() => setStartingNew(false)}
                  aria-label="Back to chats"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <h3 className="text-base font-bold">Start Direct Chat with User</h3>
              </div>
              <p className="text-xs text-muted-foreground">
                Choose any user account to send a direct admin message (even if they haven&apos;t
                messaged support yet).
              </p>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold">Select Recipient</label>
                <CustomSelect
                  id="support-target-user"
                  variant="field"
                  ariaLabel="Select user to message"
                  className="sm:w-full"
                  value={newTargetUserId}
                  onChange={setNewTargetUserId}
                  options={directory.map((u) => ({
                    value: u.id,
                    label: `${u.displayName} (@${u.username} • ${u.role})`,
                  }))}
                />
              </div>
            </div>

            <form onSubmit={handleSend} className="mt-6 flex items-center gap-2 border-t pt-4">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message to this user..."
                className="min-w-0 flex-1 rounded-xl"
                required
              />
              <Button type="submit" disabled={sending} className="shrink-0 gap-1.5 rounded-xl">
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Send</span>
              </Button>
            </form>
          </div>
        ) : selectedThread ? (
          <>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b p-3.5 sm:p-4">
              <div className="flex min-w-0 items-center gap-2.5">
                {actorIsAdmin ? (
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Back to chats"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
                <UserAvatar
                  name={selectedThread.userName}
                  className="h-9 w-9 shrink-0 text-xs"
                />
                <div className="min-w-0">
                  <h3 className="break-words text-sm font-bold">
                    {actorIsAdmin ? selectedThread.userName : "SideQuest Admin Support"}
                  </h3>
                  <p className="break-words text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
                    {selectedThread.userEmail} • {selectedThread.subject}
                  </p>
                </div>
              </div>
              {actorIsAdmin ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void toggleStatus(selectedThread)}
                  className="h-8 gap-1 rounded-xl text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {selectedThread.status === "open" ? "Mark Resolved" : "Reopen Thread"}
                  </span>
                </Button>
              ) : null}
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain bg-muted/20 p-4">
              {selectedThread.messages.map((m) => {
                const isMine = m.senderId === actor.id;
                const isAdminSender = isAdminRole(m.senderRole);
                return (
                  <div
                    key={m.id}
                    className={cn(
                      "flex max-w-[85%] min-w-0 flex-col gap-1 rounded-2xl px-3.5 py-2.5 text-sm shadow-xs",
                      isMine
                        ? "self-end bg-primary text-primary-foreground"
                        : "self-start border bg-card text-foreground",
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] opacity-80">
                      <span className="break-words font-bold">{m.senderName}</span>
                      {isAdminSender ? (
                        <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono uppercase">
                          {m.senderRole === "super_admin" ? "Super Admin" : "Admin"}
                        </span>
                      ) : null}
                      <span>• {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                    <p className="whitespace-pre-wrap break-words leading-relaxed [overflow-wrap:anywhere]">
                      {m.content}
                    </p>
                  </div>
                );
              })}
            </div>

            {!actorIsAdmin &&
            selectedThread.messages.length > 0 &&
            selectedThread.messages[selectedThread.messages.length - 1]?.senderRole === "user" ? (
              <div className="shrink-0 border-t bg-muted/30 px-4 py-3 text-center text-xs font-medium text-muted-foreground">
                Message sent. Please wait for an Admin reply before sending another message.
              </div>
            ) : (
              <form
                onSubmit={handleSend}
                className="flex shrink-0 items-center gap-2 border-t bg-card p-3"
              >
                <Input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    actorIsAdmin
                      ? `Reply to ${selectedThread.userName}...`
                      : "Message Admin Support..."
                  }
                  className="min-w-0 flex-1 rounded-xl"
                  required
                />
                <Button type="submit" disabled={sending} className="shrink-0 gap-1.5 rounded-xl">
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Send</span>
                </Button>
              </form>
            )}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <MessageCircle className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                {actorIsAdmin && threads.length > 0 ? "No chat selected" : "Need help from Admin?"}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {actorIsAdmin && threads.length > 0
                  ? "Select a conversation on the left or click + New to message any user."
                  : "Start a direct support conversation with Super Admin & Admins below."}
              </p>
            </div>
            {!actorIsAdmin || threads.length === 0 ? (
              <form onSubmit={handleSend} className="mt-2 flex w-full max-w-md items-center gap-2">
                <Input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write your message to Admin Support..."
                  className="min-w-0 flex-1 rounded-xl"
                  required
                />
                <Button type="submit" disabled={sending} className="shrink-0 rounded-xl">
                  Send
                </Button>
              </form>
            ) : null}
          </div>
        )}
      </Card>
    </div>
  );
}
