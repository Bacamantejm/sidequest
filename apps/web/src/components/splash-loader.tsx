"use client";

import * as React from "react";
import { SideQuestIcon } from "@/components/ui/sidequest-icon";
import { cn } from "@/lib/utils";

export function BrandLoader({ label = "Loading SideQuest..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className="relative inline-flex h-16 w-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-2xl border-2 border-primary/20 border-t-primary"
        />
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-glow">
          <SideQuestIcon className="h-6 w-6" aria-hidden="true" />
        </span>
      </div>
      <span className="font-display text-sm font-semibold tracking-tight text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

export function SplashLoader() {
  const [phase, setPhase] = React.useState<"visible" | "fading" | "done">("visible");

  React.useEffect(() => {
    const fadeTimer = window.setTimeout(() => setPhase("fading"), 280);
    const doneTimer = window.setTimeout(() => setPhase("done"), 560);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      aria-hidden={phase === "fading"}
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center bg-background transition-opacity duration-300",
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100",
      )}
    >
      <BrandLoader />
    </div>
  );
}
