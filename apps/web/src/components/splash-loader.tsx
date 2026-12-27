"use client";

import * as React from "react";
import { SideQuestIcon } from "@/components/ui/sidequest-icon";
import { cn } from "@/lib/utils";

const INTRO_STORAGE_KEY = "sq_site_intro_seen";

const TRIPTYCH_CARDS = [
  {
    src: "/hero/hero-1.jpg",
    label: "Post",
    accent: "hsl(var(--primary) / 0.22)",
    delay: "560ms",
    offsetClass: "-mt-4 sm:-mt-8",
  },
  {
    src: "/hero/hero-2.jpg",
    label: "Help",
    accent: "hsl(var(--secondary) / 0.55)",
    delay: "700ms",
    offsetClass: "mt-6 sm:mt-10",
  },
  {
    src: "/hero/hero-3.jpg",
    label: "Earn",
    accent: "hsl(var(--success) / 0.22)",
    delay: "840ms",
    offsetClass: "-mt-2 sm:-mt-5",
  },
] as const;

const SHUTTER_COLUMNS = [0, 55, 110, 165, 220] as const;

export function BrandLoader({ label = "Loading SideQuest..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className="relative inline-flex h-16 w-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-primary/20 border-t-primary"
        />
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full">
          <SideQuestIcon className="h-12 w-12" aria-hidden="true" />
        </span>
      </div>
      <span className="font-display text-sm font-semibold tracking-tight text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

/**
 * Full-screen (~4.3s) cinematic site-entry intro ("The Quest Stage").
 * Plays once per fresh browser session (skipped on refresh via sessionStorage
 * and zero-flash <head> gate). Distinct from /auth/login's Compass Unfold.
 */
export function SplashLoader() {
  const [phase, setPhase] = React.useState<"play" | "exit" | "done">("play");
  const exitTimerRef = React.useRef<number | null>(null);
  const doneTimerRef = React.useRef<number | null>(null);
  const phaseRef = React.useRef<"play" | "exit" | "done">("play");

  const cleanupDom = React.useCallback(() => {
    if (typeof document !== "undefined") {
      delete document.documentElement.dataset.sqIntro;
      document.body.style.overflow = "";
    }
  }, []);

  const finishNow = React.useCallback(() => {
    if (phaseRef.current === "done") return;
    if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
    phaseRef.current = "done";
    cleanupDom();
    setPhase("done");
  }, [cleanupDom]);

  const startExit = React.useCallback(() => {
    if (phaseRef.current === "done") return;
    if (phaseRef.current === "exit") {
      finishNow();
      return;
    }
    if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
    phaseRef.current = "exit";
    setPhase("exit");
    doneTimerRef.current = window.setTimeout(finishNow, 880);
  }, [finishNow]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const shouldPlay = document.documentElement.dataset.sqIntro === "1";
    if (!shouldPlay) {
      phaseRef.current = "done";
      setPhase("done");
      return;
    }

    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Ignore storage quota / privacy mode restrictions
    }

    document.body.style.overflow = "hidden";

    exitTimerRef.current = window.setTimeout(() => {
      phaseRef.current = "exit";
      setPhase("exit");
    }, 3450);

    doneTimerRef.current = window.setTimeout(() => {
      finishNow();
    }, 4350);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        e.preventDefault();
        startExit();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
      window.removeEventListener("keydown", onKeyDown);
      cleanupDom();
    };
  }, [cleanupDom, finishNow, startExit]);

  if (phase === "done") return null;

  const isExiting = phase === "exit";

  return (
    <div
      role="presentation"
      onClick={startExit}
      aria-label="SideQuest welcome sequence"
      className={cn(
        "sq-site-intro-root fixed inset-0 z-[100] overflow-hidden select-none",
        isExiting && "pointer-events-none",
      )}
    >
      {/* 5-Column Full-Height Architectural Shutters (lift in a staggered wave on exit) */}
      <div aria-hidden="true" className="absolute inset-0 grid grid-cols-5">
        {SHUTTER_COLUMNS.map((delayMs, idx) => (
          <div
            key={delayMs}
            style={{ "--sq-shutter-delay": `${delayMs}ms` } as React.CSSProperties}
            className={cn(
              "relative h-full w-full bg-background",
              idx < SHUTTER_COLUMNS.length - 1 && "border-r border-border/35",
              isExiting && "sq-epic-shutter-up",
            )}
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-60"
              style={{
                backgroundImage:
                  "linear-gradient(to bottom, hsl(var(--primary) / 0.06), transparent 36%, hsl(var(--secondary) / 0.14) 100%)",
              }}
            />
          </div>
        ))}
      </div>

      {/* Main Full-Screen Cinematic Stage */}
      <div
        className={cn(
          "relative flex h-full w-full items-center justify-center overflow-hidden",
          isExiting && "sq-epic-stage-out",
        )}
      >
        {/* Subtle full-screen architectural grid & sweeping warm-gold spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              "linear-gradient(to right, hsl(var(--border) / 0.25) 1px, transparent 1px), linear-gradient(to bottom, hsl(var(--border) / 0.25) 1px, transparent 1px)",
            backgroundSize: "72px 72px",
          }}
        />
        <div
          aria-hidden="true"
          className="sq-epic-spotlight pointer-events-none absolute left-1/2 top-1/2 h-[90vmax] w-[90vmax] rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, hsl(var(--primary) / 0.20) 0%, hsl(var(--secondary) / 0.24) 38%, transparent 68%)",
          }}
        />

        {/* Oversized Edge-to-Edge Kinetic Watermark Sweep */}
        <div
          aria-hidden="true"
          className="sq-epic-watermark pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 whitespace-nowrap text-center font-display text-[22vw] font-extrabold uppercase tracking-[-0.06em] text-foreground/[0.035]"
        >
          SIDEQUEST
        </div>

        {/* Full-Viewport Cinema Framing Brackets & Corner Labels */}
        <div
          aria-hidden="true"
          className="sq-epic-frame pointer-events-none absolute inset-4 sm:inset-7"
        >
          <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-primary/55 sm:h-6 sm:w-6" />
          <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-primary/55 sm:h-6 sm:w-6" />
          <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-primary/55 sm:h-6 sm:w-6" />
          <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-primary/55 sm:h-6 sm:w-6" />

          <span className="absolute left-4 top-3 font-mono text-[10px] font-semibold uppercase tracking-[0.26em] text-muted-foreground/80 sm:left-5 sm:top-3.5 sm:text-[11px]">
            Campus &amp; Community
          </span>
          <span className="absolute right-4 top-3 font-mono text-[10px] font-semibold uppercase tracking-[0.26em] text-primary sm:right-5 sm:top-3.5 sm:text-[11px]">
            Ready
          </span>
          <span className="absolute bottom-3 left-4 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground/70 sm:bottom-3.5 sm:left-5 sm:text-[11px]">
            Neighbor Heroes
          </span>
          <span className="absolute bottom-3 right-4 font-mono text-[10px] font-medium text-muted-foreground/70 sm:bottom-3.5 sm:right-5 sm:text-[11px]">
            Tap to skip
          </span>
        </div>

        {/* Act 1: Full-Width Gold Horizon Meridian */}
        <div
          aria-hidden="true"
          className="sq-epic-meridian pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 origin-center"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, hsl(var(--primary) / 0.85) 25%, hsl(var(--primary)) 50%, hsl(var(--primary) / 0.85) 75%, transparent 100%)",
          }}
        />

        {/* Act 2: Full-Screen Staggered Community Portrait Triptych */}
        <div
          aria-hidden="true"
          className="sq-epic-triptych pointer-events-none absolute inset-0 flex items-center justify-center px-5 sm:px-14"
        >
          <div className="grid w-full max-w-5xl grid-cols-3 gap-3 sm:gap-7">
            {TRIPTYCH_CARDS.map((card) => (
              <div
                key={card.label}
                style={{ "--sq-card-delay": card.delay } as React.CSSProperties}
                className={cn(
                  "sq-epic-triptych-card relative aspect-[3/4.6] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-elevated sm:aspect-[3/4.1] sm:rounded-3xl",
                  card.offsetClass,
                )}
              >
                <img
                  src={card.src}
                  alt=""
                  className="sq-epic-triptych-img h-full w-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, hsl(var(--background) / 0.82) 0%, ${card.accent} 45%, transparent 100%)`,
                  }}
                />
                <span className="absolute bottom-3 left-3 font-display text-sm font-bold uppercase tracking-[0.14em] text-foreground sm:bottom-5 sm:left-5 sm:text-lg">
                  {card.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Act 2 Kinetic Beat: POST. HELP. EARN. */}
        <div
          aria-hidden="true"
          className="sq-epic-beat pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-6"
        >
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center font-display text-4xl font-extrabold uppercase tracking-[-0.03em] text-foreground sm:gap-x-7 sm:text-7xl">
            <span style={{ "--sq-word-delay": "900ms" } as React.CSSProperties} className="sq-epic-word">
              Post<span className="text-primary">.</span>
            </span>
            <span style={{ "--sq-word-delay": "1120ms" } as React.CSSProperties} className="sq-epic-word">
              Help<span className="text-primary">.</span>
            </span>
            <span style={{ "--sq-word-delay": "1340ms" } as React.CSSProperties} className="sq-epic-word">
              Earn<span className="text-primary">.</span>
            </span>
          </div>
        </div>

        {/* Act 3: Monumental Center Crest & Wordmark Lockup */}
        <div className="relative z-20 flex flex-col items-center px-6 text-center">
          <div className="sq-epic-crest relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
            <span
              aria-hidden="true"
              className="sq-epic-halo absolute inset-[-12px] rounded-full border border-primary/45"
            />
            <span
              aria-hidden="true"
              className="sq-epic-halo-outer absolute inset-[-28px] rounded-full border border-dashed border-primary/25"
            />
            <div className="inline-flex h-20 w-20 items-center justify-center rounded-full border border-border/70 bg-card/95 shadow-elevated backdrop-blur-md sm:h-24 sm:w-24">
              <SideQuestIcon className="h-14 w-14 sm:h-16 sm:w-16" aria-hidden="true" />
            </div>
          </div>

          <div className="mt-6 overflow-hidden">
            <p className="sq-epic-title font-display text-[clamp(2.9rem,11vw,7.4rem)] font-extrabold leading-[0.94] tracking-[-0.04em] text-foreground">
              Side<span className="text-primary">Quest</span>
            </p>
          </div>

          <p className="sq-epic-subtitle mt-4 max-w-md text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground sm:text-sm">
            Everyday favors, campus &amp; beyond
          </p>
        </div>

        {/* Full-Width Bottom Progress Horizon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-border/35"
        >
          <div className="sq-epic-progress h-full w-full origin-left bg-primary" />
        </div>
      </div>
    </div>
  );
}
