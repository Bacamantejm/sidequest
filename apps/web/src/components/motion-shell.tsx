"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  return (
    <div key={pathname} className="sq-page-enter">
      {children}
    </div>
  );
}

export function ScrollEffects() {
  const pathname = usePathname() ?? "/";

  React.useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      doc.style.setProperty("--sq-scroll-progress", progress.toFixed(4));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  React.useEffect(() => {
    const reveal = (el: Element) => {
      el.setAttribute("data-revealed", "true");
    };

    if (typeof IntersectionObserver === "undefined") {
      document.querySelectorAll<HTMLElement>(".sq-reveal").forEach(reveal);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal(entry.target);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" },
    );

    const observeAll = () => {
      const targets = document.querySelectorAll<HTMLElement>('.sq-reveal:not([data-revealed="true"])');
      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.96) {
          reveal(el);
        } else {
          observer.observe(el);
        }
      });
    };

    const rafId = window.requestAnimationFrame(observeAll);

    const main = document.getElementById("main-content");
    const mutationObserver = main
      ? new MutationObserver(() => {
          observeAll();
        })
      : null;

    if (main && mutationObserver) {
      mutationObserver.observe(main, { childList: true, subtree: true });
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      mutationObserver?.disconnect();
    };
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className="sq-scroll-progress pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] origin-left bg-gradient-to-r from-primary via-[#7C5CFF] to-amber-400"
    />
  );
}
