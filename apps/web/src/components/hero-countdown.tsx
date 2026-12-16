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
    <div
      className="mt-2 flex flex-wrap items-center gap-3 sm:gap-4"
      aria-label="Live campus quest timer"
    >
      {items.map((item, idx) => (
        <React.Fragment key={item.label}>
          <div className="flex flex-col items-center">
            <span className="text-[11px] font-medium text-muted-foreground">{item.label}</span>
            <span className="mt-0.5 font-display text-3xl font-bold tabular-nums tracking-tight text-foreground sm:text-4xl">
              {item.value}
            </span>
          </div>
          {idx < items.length - 1 ? (
            <span
              aria-hidden="true"
              className="mt-4 font-display text-2xl font-bold text-foreground/70 sm:text-3xl"
            >
              :
            </span>
          ) : null}
        </React.Fragment>
      ))}
    </div>
  );
}
