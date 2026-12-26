"use client";

import * as React from "react";
import { SideQuestIcon } from "@/components/ui/sidequest-icon";
import { cn } from "@/lib/utils";

interface AuthIntroOverlayProps {
  onSplitStart?: () => void;
  onComplete: () => void;
}

/**
 * Full-screen (~2.7s) "Compass Unfold" introduction for /auth/login.
 * Uses the full viewport with architectural compass crosshairs, expanding
 * astrolabe rings, masked kinetic wordmark, and a split curtain opening
 * seamlessly along the 50/50 login seam.
 */
export function AuthIntroOverlay({ onSplitStart, onComplete }: AuthIntroOverlayProps) {
  const [phase, setPhase] = React.useState<"play" | "split" | "done">("play");
  const finishedRef = React.useRef(false);

  const finishNow = React.useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onSplitStart?.();
    setPhase("done");
    onComplete();
  }, [onComplete, onSplitStart]);

  React.useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      finishNow();
      return;
    }

    const splitTimer = window.setTimeout(() => {
      setPhase("split");
      onSplitStart?.();
    }, 1820);

    const doneTimer = window.setTimeout(() => {
      finishNow();
    }, 2700);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        finishNow();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(splitTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [finishNow, onSplitStart]);

  if (phase === "done") return null;

  const isSplitting = phase === "split";

  return (
    <div
      role="presentation"
      onClick={finishNow}
      aria-label="SideQuest introduction"
      className={cn(
        "fixed inset-0 z-50 overflow-hidden select-none",
        isSplitting && "pointer-events-none",
      )}
    >
      {/* Twin Full-Height Architectural Split Curtains (part along exact 50/50 seam) */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 left-0 w-1/2 border-r border-border/50 bg-background",
          isSplitting && "sq-intro-curtain-left",
        )}
        style={{
          backgroundImage:
            "radial-gradient(circle at 100% 50%, hsl(var(--primary) / 0.10), transparent 62%)",
        }}
      />
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 right-0 w-1/2 bg-background",
          isSplitting && "sq-intro-curtain-right",
        )}
        style={{
          backgroundImage:
            "radial-gradient(circle at 0% 50%, hsl(var(--secondary) / 0.65), transparent 65%)",
        }}
      />

      {/* Full-Screen Compass Geometry & Center Stage */}
      <div
        className={cn(
          "relative flex h-full w-full items-center justify-center",
          isSplitting && "sq-intro-stage-exit",
        )}
      >
        {/* Soft center ambient glow */}
        <div
          aria-hidden="true"
          className="sq-intro-aura pointer-events-none absolute left-1/2 top-1/2 h-[64vmin] w-[64vmin] rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, hsl(var(--primary) / 0.16) 0%, hsl(var(--secondary) / 0.18) 48%, transparent 72%)",
          }}
        />

        {/* Edge-to-edge precision crosshairs */}
        <div
          aria-hidden="true"
          className="sq-intro-axis-x pointer-events-none absolute inset-x-0 top-1/2 h-px origin-center bg-border/60"
        />
        <div
          aria-hidden="true"
          className="sq-intro-axis-y pointer-events-none absolute inset-y-0 left-1/2 w-px origin-center bg-border/60"
        />

        {/* Full-screen concentric astrolabe rings */}
        <div
          aria-hidden="true"
          style={{ "--sq-delay": "90ms" } as React.CSSProperties}
          className="sq-intro-ring pointer-events-none absolute left-1/2 top-1/2 h-[290px] w-[290px] rounded-full border border-foreground/[0.08] sm:h-[340px] sm:w-[340px]"
        />
        <div
          aria-hidden="true"
          style={{ "--sq-delay": "190ms" } as React.CSSProperties}
          className="sq-intro-ring pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] rounded-full border border-foreground/[0.06] sm:h-[600px] sm:w-[600px]"
        />
        <div
          aria-hidden="true"
          style={{ "--sq-delay": "290ms" } as React.CSSProperties}
          className="sq-intro-ring pointer-events-none absolute left-1/2 top-1/2 h-[780px] w-[780px] rounded-full border border-foreground/[0.045] sm:h-[920px] sm:w-[920px]"
        />

        {/* Slow rotating dashed compass orbital ring */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 600"
          className="sq-intro-orbit pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] text-primary/35 sm:h-[480px] sm:w-[480px]"
        >
          <circle
            cx="300"
            cy="300"
            r="288"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="3 14"
          />
          <circle cx="300" cy="12" r="3.5" fill="currentColor" />
          <circle cx="588" cy="300" r="2.5" fill="currentColor" opacity="0.7" />
          <circle cx="300" cy="588" r="2.5" fill="currentColor" opacity="0.7" />
          <circle cx="12" cy="300" r="2.5" fill="currentColor" opacity="0.7" />
        </svg>

        {/* Full-viewport subtle cardinal waypoints */}
        <span
          aria-hidden="true"
          style={{ "--sq-delay": "820ms" } as React.CSSProperties}
          className="sq-intro-cardinal pointer-events-none absolute top-7 left-1/2 -translate-x-1/2 font-mono text-[11px] font-semibold tracking-[0.3em] text-muted-foreground/70"
        >
          N
        </span>
        <span
          aria-hidden="true"
          style={{ "--sq-delay": "920ms" } as React.CSSProperties}
          className="sq-intro-cardinal pointer-events-none absolute bottom-7 left-1/2 -translate-x-1/2 font-mono text-[11px] font-semibold tracking-[0.3em] text-muted-foreground/70"
        >
          S
        </span>
        <span
          aria-hidden="true"
          style={{ "--sq-delay": "880ms" } as React.CSSProperties}
          className="sq-intro-cardinal pointer-events-none absolute left-7 top-1/2 hidden -translate-y-1/2 font-mono text-[11px] font-semibold tracking-[0.3em] text-muted-foreground/70 sm:block"
        >
          W
        </span>
        <span
          aria-hidden="true"
          style={{ "--sq-delay": "880ms" } as React.CSSProperties}
          className="sq-intro-cardinal pointer-events-none absolute right-7 top-1/2 hidden -translate-y-1/2 font-mono text-[11px] font-semibold tracking-[0.3em] text-muted-foreground/70 sm:block"
        >
          E
        </span>

        {/* Center Hero Lockup */}
        <div className="relative z-10 flex flex-col items-center px-6 text-center">
          <div className="sq-intro-crest inline-flex h-20 w-20 items-center justify-center rounded-full border border-border/60 bg-card/90 shadow-soft backdrop-blur-md sm:h-24 sm:w-24">
            <SideQuestIcon className="h-14 w-14 sm:h-16 sm:w-16" aria-hidden="true" />
          </div>

          <div className="mt-6 overflow-hidden">
            <p className="sq-intro-wordmark font-display text-4xl font-bold text-foreground sm:text-6xl">
              SideQuest
            </p>
          </div>

          {/* Warm gold horizon sweep line */}
          <div
            aria-hidden="true"
            className="sq-intro-beam mt-4 h-[2px] w-36 origin-center rounded-full bg-primary sm:w-44"
          />

          <p className="sq-intro-tagline mt-4 text-xs font-medium tracking-[0.16em] uppercase text-muted-foreground sm:text-sm">
            Every favor starts a quest
          </p>
        </div>

        {/* Quiet bottom-right skip hint */}
        <span
          style={{ "--sq-delay": "1100ms" } as React.CSSProperties}
          className="sq-intro-cardinal pointer-events-none absolute bottom-6 right-6 hidden font-mono text-[11px] text-muted-foreground/60 sm:block"
        >
          Click anywhere to skip
        </span>
      </div>
    </div>
  );
}
