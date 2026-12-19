"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Maximize2, Minus, SendHorizontal, X } from "lucide-react";
import type { SupportThread } from "@/lib/support-chat-store";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

export interface FloatingChatWindowState {
  threadId: string;
  minimized: boolean;
}

interface FloatingMessengerDockProps {
  openChats: FloatingChatWindowState[];
  threads: SupportThread[];
  isAdmin: boolean;
  currentUserId?: string | null;
  onToggleMinimize: (threadId: string) => void;
  onClose: (threadId: string) => void;
  onSendMessage: (threadId: string, content: string) => Promise<void>;
}

function formatMsgTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function FloatingChatCard({
  thread,
  minimized,
  isAdmin,
  currentUserId,
  onToggleMinimize,
  onClose,
  onSendMessage,
}: {
  thread: SupportThread;
  minimized: boolean;
  isAdmin: boolean;
  currentUserId?: string | null;
  onToggleMinimize: () => void;
  onClose: () => void;
  onSendMessage: (content: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const peerTitle = isAdmin ? thread.userName : "SideQuest Admin Support";
  const peerSub = isAdmin ? `@${thread.userUsername} • ${thread.subject}` : thread.subject;
  const unread = isAdmin ? thread.unreadByAdmin : thread.unreadByUser;

  useEffect(() => {
    if (!minimized && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [minimized, thread.messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await onSendMessage(text);
      setDraft("");
    } finally {
      setSending(false);
    }
  };

  if (minimized) {
    return (
      <div className="group pointer-events-auto relative mb-3 inline-flex items-center justify-center sm:mb-4">
        <button
          type="button"
          onClick={onToggleMinimize}
          title={`Open chat with ${peerTitle}`}
          aria-label={`Open chat with ${peerTitle}`}
          className="relative rounded-full shadow-lg ring-2 ring-background transition-transform duration-200 hover:scale-105 active:scale-95"
        >
          <UserAvatar name={peerTitle} className="h-12 w-12 rounded-full text-sm font-bold" />
          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />
          {unread ? (
            <span className="absolute -left-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-card bg-primary" />
          ) : null}
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close chat with ${peerTitle}`}
          className="absolute -right-1 -top-1 inline-flex h-5 w-5 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-sm transition-all hover:bg-destructive hover:text-destructive-foreground sm:opacity-0 sm:group-hover:opacity-100"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label={`Chat with ${peerTitle}`}
      className="pointer-events-auto flex w-full flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl sm:w-[340px] sm:rounded-b-none sm:rounded-t-2xl sm:border-b-0"
    >
      {/* Messenger Header */}
      <div className="flex items-center justify-between gap-2 border-b bg-card px-3 py-2.5">
        <button
          type="button"
          onClick={onToggleMinimize}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          title="Minimize chat"
        >
          <span className="relative shrink-0">
            <UserAvatar name={peerTitle} className="h-8 w-8 rounded-full text-xs" />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold leading-tight text-foreground">{peerTitle}</p>
            <p className="truncate text-[10px] text-muted-foreground">{peerSub}</p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <Link
            href={`/support?thread=${thread.id}`}
            title="Open in full Support Inbox"
            aria-label="Open in full Support Inbox"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={onToggleMinimize}
            title="Minimize"
            aria-label="Minimize chat"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label={`Close chat with ${peerTitle}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-primary transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Message Stream */}
      <div
        ref={scrollRef}
        className="flex h-[270px] flex-col gap-2.5 overflow-y-auto bg-background/40 px-3 py-3"
      >
        {thread.messages.length === 0 ? (
          <p className="my-auto text-center text-xs text-muted-foreground">
            Say hi to start the conversation!
          </p>
        ) : (
          thread.messages.map((m, idx) => {
            const isMine = currentUserId
              ? m.senderId === currentUserId
              : isAdmin
                ? m.senderRole !== "user"
                : m.senderRole === "user";
            const isLastMine = isMine && idx === thread.messages.length - 1;
            return (
              <div key={m.id} className="flex flex-col">
                <div
                  className={cn(
                    "flex items-end gap-1.5",
                    isMine ? "justify-end" : "justify-start",
                  )}
                >
                  {!isMine ? (
                    <UserAvatar
                      name={m.senderName}
                      className="mb-0.5 h-6 w-6 shrink-0 rounded-full text-[9px]"
                    />
                  ) : null}
                  <div
                    className={cn(
                      "max-w-[78%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-xs",
                      isMine
                        ? "rounded-br-sm bg-primary text-primary-foreground"
                        : "rounded-bl-sm bg-muted text-foreground",
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.content}</p>
                    <p
                      className={cn(
                        "mt-1 text-[9px]",
                        isMine ? "text-right text-primary-foreground/75" : "text-muted-foreground",
                      )}
                    >
                      {formatMsgTime(m.createdAt)}
                    </p>
                  </div>
                </div>
                {isLastMine ? (
                  <span className="mt-0.5 pr-1 text-right text-[10px] text-muted-foreground">
                    Sent
                  </span>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {/* Quick Reply Composer (one message at a time for users until Admin replies) */}
      {!isAdmin &&
      thread.messages.length > 0 &&
      thread.messages[thread.messages.length - 1]?.senderRole === "user" ? (
        <div className="border-t bg-muted/30 px-3 py-2.5 text-center text-[11px] font-medium text-muted-foreground">
          Message sent. Please wait for an Admin reply before sending another message.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t bg-card px-2.5 py-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${isAdmin ? thread.userName.split(" ")[0] : "Admin"}...`}
            className="h-9 min-w-0 flex-1 rounded-full border bg-muted/40 px-3.5 text-xs outline-none transition-colors focus:border-primary/40 focus:bg-background"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SendHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </section>
  );
}

export function FloatingMessengerDock({
  openChats,
  threads,
  isAdmin,
  currentUserId,
  onToggleMinimize,
  onClose,
  onSendMessage,
}: FloatingMessengerDockProps) {
  const visible = openChats
    .map((win) => {
      const existing = threads.find((t) => t.id === win.threadId);
      if (existing) return { win, thread: existing };
      if (win.threadId === "new-support-user") {
        const starter: SupportThread = {
          id: "new-support-user",
          userId: "me",
          userName: "SideQuest Admin Support",
          userUsername: "admin",
          userEmail: "",
          subject: "Account & Platform Support",
          status: "open",
          unreadByAdmin: false,
          unreadByUser: false,
          updatedAt: new Date().toISOString(),
          messages: [],
        };
        return { win, thread: starter };
      }
      return null;
    })
    .filter((item): item is { win: FloatingChatWindowState; thread: SupportThread } =>
      Boolean(item),
    );

  if (visible.length === 0) return null;

  return (
    <div
      aria-label="Floating Messenger chats"
      className="pointer-events-none fixed inset-x-2 bottom-20 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:bottom-0 sm:right-5 sm:flex-row sm:items-end sm:gap-3"
    >
      {visible.map(({ win, thread }, idx) => (
        <div
          key={thread.id}
          className={cn(
            win.minimized ? "w-auto" : "w-full sm:w-auto",
            // On mobile, show only the most recently opened chat to keep the screen clean
            idx < visible.length - 1 ? "hidden sm:block" : "block",
          )}
        >
          <FloatingChatCard
            thread={thread}
            minimized={win.minimized}
            isAdmin={isAdmin}
            currentUserId={currentUserId}
            onToggleMinimize={() => onToggleMinimize(thread.id)}
            onClose={() => onClose(thread.id)}
            onSendMessage={(content) => onSendMessage(thread.id, content)}
          />
        </div>
      ))}
    </div>
  );
}
