"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { SideQuestIcon } from "@/components/ui/sidequest-icon";

export function SiteFooter({
  isSuperAdmin = false,
  isModerator = false,
}: {
  isSuperAdmin?: boolean;
  isModerator?: boolean;
}) {
  const pathname = usePathname() ?? "/";
  if (pathname.startsWith("/auth")) return null;

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="relative mt-6 bg-card/85 pb-24 pt-10 text-xs text-muted-foreground lg:pb-8">
      {/* Subtle violet gradient hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent"
      />

      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand & Trust Identity */}
          <div className="flex flex-col items-start gap-3 md:col-span-5">
            <Link
              href="/"
              className="group inline-flex items-center gap-2.5 rounded-xl font-display text-base font-bold tracking-tight text-foreground"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-105">
                <SideQuestIcon className="h-8 w-8" aria-hidden="true" />
              </span>
              <span>SideQuest</span>
            </Link>

            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              Everyday favors, skill swaps, and 15-minute campus missions backed by peer trust and
              protected credit holds.
            </p>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                Campus Verified
              </span>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                Safe Talk Box
              </span>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                Treat Jar Protection
              </span>
            </div>
          </div>

          {/* Link Columns */}
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:col-span-7"
          >
            <div className="flex flex-col gap-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                Explore
              </h3>
              <ul className="flex flex-col gap-2">
                <li>
                  <Link href="/" className="transition-colors hover:text-primary">
                    Quest Board
                  </Link>
                </li>
                {!isSuperAdmin ? (
                  <>
                    <li>
                      <Link href="/quests/new" className="transition-colors hover:text-primary">
                        Post a Quest
                      </Link>
                    </li>
                    <li>
                      <Link href="/leaderboard" className="transition-colors hover:text-primary">
                        Neighbor Heroes
                      </Link>
                    </li>
                  </>
                ) : null}
              </ul>
            </div>

            <div className="flex flex-col gap-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                {isSuperAdmin ? "Oversight" : "Treat Jar"}
              </h3>
              <ul className="flex flex-col gap-2">
                {!isSuperAdmin ? (
                  <li>
                    <Link href="/rewards" className="transition-colors hover:text-primary">
                      Treat Shop
                    </Link>
                  </li>
                ) : (
                  <li>
                    <Link href="/admin" className="transition-colors hover:text-primary">
                      Admin Console
                    </Link>
                  </li>
                )}
                <li>
                  <Link href="/wallet" className="transition-colors hover:text-primary">
                    {isSuperAdmin ? "Platform Transactions" : "Wallet & History"}
                  </Link>
                </li>
                <li>
                  <Link href="/support" className="transition-colors hover:text-primary">
                    Support Chat
                  </Link>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                Help &amp; Legal
              </h3>
              <ul className="flex flex-col gap-2">
                {isModerator ? (
                  <li>
                    <Link href="/moderation" className="transition-colors hover:text-primary">
                      Moderation Queue
                    </Link>
                  </li>
                ) : null}
                <li>
                  <Link href="/profile" className="transition-colors hover:text-primary">
                    Profile &amp; Pass
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="transition-colors hover:text-primary">
                    FAQ
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="transition-colors hover:text-primary">
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="transition-colors hover:text-primary">
                    Privacy Policy
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          <p className="text-xs text-muted-foreground">
            &copy; 2026 SideQuest &bull; Peer-powered campus community
          </p>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <span>Back to top</span>
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
}
