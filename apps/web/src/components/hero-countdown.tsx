"use client";

import * as React from "react";

interface HeroCountdownProps {
  openCount: number;
  initialSeconds?: number;
}

export function HeroCountdown({ openCount, initialSeconds = 1739 }: HeroCountdownProps) {
  const [secondsLeft, setSecondsLeft] = React.useState(initialSeconds);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : initialSeconds));
    }, 1000);
    return () => window.clearInterval(id);
  }, [initialSeconds]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const pad = (n: number) => String(n).padStart(2, "0");

  const items = [
    { label: "Open", value: pad(openCount) },
    { label: "Hours", value: "00" },
    { label: "Minutes", value: pad(mins) },
    { label: "Seconds", value: pad(secs) },
  ];

  return (
    <div className="mt-1 w-full sm:mt-2 sm:w-auto" aria-label="Live campus quest timer">
      {/* Compact 4-column metric bar on mobile */}
      <div className="grid grid-cols-4 divide-x divide-border/70 rounded-xl border bg-card/85 py-2.5 text-center shadow-soft sm:hidden">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col items-center px-1">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {item.label}
            </span>
            <span className="mt-0.5 font-mono text-xl font-bold tabular-nums tracking-tight text-foreground">
              {item.value}
            </span>
          </div>
        ))}
      </div>

      {/* Editorial colon timer on sm+ */}
      <div className="hidden flex-wrap items-center gap-4 sm:flex">
        {items.map((item, idx) => (
          <React.Fragment key={item.label}>
            <div className="flex flex-col items-center">
              <span className="text-[11px] font-medium text-muted-foreground">{item.label}</span>
              <span className="mt-0.5 font-display text-4xl font-bold tabular-nums tracking-tight text-foreground">
                {item.value}
              </span>
            </div>
            {idx < items.length - 1 ? (
              <span
                aria-hidden="true"
                className="mt-4 font-display text-3xl font-bold text-foreground/70"
              >
                :
              </span>
            ) : null}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
