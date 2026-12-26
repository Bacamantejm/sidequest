# SideQuest Engineering & UX Guide

Ground rules for working in `C:\Sidequest\sidequest`. Keep changes small, user-focused, and grounded in the actual codebase.

---

## 1. UX Priority & Anti-Vibecoded UI Rules

Design for real users first. Every screen should feel calm, obvious, and fast to use.

- **Prioritize user experience:** Make the primary action unmistakable, keep visual hierarchy clear, and minimize clicks to complete core flows (browse, post, apply, chat, complete, pay).
- **Minimal helper text:** Cut redundant helper captions, filler subheadings, and obvious instructions under self-explanatory inputs, titles, cards, or buttons. Add helper text only when it prevents real ambiguity or error.
- **No gradient galore & soft shadows only:** Never add multi-color gradient borders, glowing neon cards, rainbow text, or heavy black drop shadows (`shadow-2xl`). Use the theme-aware semantic tokens in `apps/web/src/app/globals.css` (`--background`, `--card`, `--primary`, `--secondary`, `--accent`, `--muted`, `--destructive`, `--border`, `--shadow-soft`, `--shadow-elevated`, `--shadow-glow`).
- **No modal-over-modal:** Never open a modal, dialog, or floating menu on top of another modal or popover. Swap content in place, expand inline actions inside the current panel, or route to a dedicated page instead.
- **No em dashes in copy:** Do not use `—` in UI text or microcopy. Use short, direct sentences with periods, commas, or colons.
- **Zero jargon or technical terms in UI copy:** Never expose internal field names, HTTP/SQL errors, or engineering/finance jargon (`escrow`, `ledger`, `immutable`, `audit log`, `RBAC`, `OAuth`, `OTP`, `scrypt`, `Supabase`, `Demo Mode`, `RLS`, `RPC`, `DTO`, `webhook`, `payload`, `state machine`) to users. Always use plain, friendly everyday wording (`On Hold`, `Credits Held`, `Activity History`, `Verification Code`, `Preview`).
- **No decorative emojis in UI chrome:** Use `lucide-react` or `apps/web/src/components/ui/sidequest-icon.tsx` instead of inline emojis in buttons, navbars, badges, and alerts.
- **Buttery-smooth motion & tactile feedback:** Every interactive control (buttons, chips, tabs, nav links, cards, dropdowns) must give immediate tactile feedback (`scale(0.97)` on `:active`, crisp focus ring, subtle hover on fine pointers). Keep UI transitions under `250ms` using strong `ease-out` (`var(--ease-out)`), animate only GPU-composited `transform`/`opacity` (never `transition: all` or per-scroll root CSS vars), gate hover lifts with `@media (hover: hover) and (pointer: fine)`, and respect `prefers-reduced-motion`.
- **Mobile-first & resilient layouts:** Every page, modal, card, and toolbar must work cleanly from `320px` to desktop with zero unintended horizontal overflow. Keep headers/filters compact (collapsible panels or single-line scrollable chips on small screens), maintain `>= 40px` touch targets (`48px` via `.sq-field-control` for form inputs), preserve visible `:focus-visible` outlines, and always handle loading, empty, and error states cleanly.

---

## 2. Engineering Discipline (Minimal LOC, No Over-Engineering)

Write the simplest, smallest code that cleanly solves the problem.

- **Least possible LOC:** Prefer direct, readable code over clever or verbose abstractions. Delete dead code, unused imports, and obsolete helpers rather than leaving them behind.
- **Do not over-engineer:** No speculative abstractions, premature factories, wrapper layers for single call-sites, or config flags for hypothetical future requirements.
- **Reuse before building:**
  - Put shared domain constants, economy rules, Zod schemas, DB types, XP math, timers, and state transitions in `@sidequest/shared` (`packages/shared/src/`). Never duplicate them across web and mobile.
  - Reuse existing web primitives in `apps/web/src/components/ui/` (`button`, `card`, `badge`, `input`, `textarea`, `custom-select`, `modal-dialog`, `user-avatar`, `sidequest-icon`).
- **Keep control flow flat:** Use early returns and guard clauses (`<= 2` nesting levels). Keep functions focused on one job and components modular (`< 400-500` lines).
- **Strict TypeScript & real error handling:** `strict: true` everywhere. Avoid `any` unless strictly justified. Never leave empty `catch` blocks or swallow errors silently.
- **Fix root causes, not symptoms:** Never mask layout, state, or race bugs with arbitrary `setTimeout` delays, polling watchdogs, or `!important` CSS overrides.
- **Clean up Realtime subscriptions:** Always unsubscribe Supabase Realtime channels on unmount (`useEffect` cleanup) in both Next.js and React Native.

---

## 3. Codebase Map & Active Invariants

Do not rely on duplicated prose for schema or domain definitions; read the source of truth directly.

- **Packages:**
  - `@sidequest/web` (`apps/web`): Next.js 15 App Router, Tailwind CSS, shadcn/ui primitives, API routes (`apps/web/src/app/api/*`).
  - `@sidequest/mobile` (`apps/mobile`): Expo 52, Expo Router, NativeWind.
  - `@sidequest/shared` (`packages/shared`): TypeScript + Zod, built with `tsup` and tested with `vitest`.
  - `supabase/`: SQL migrations (`supabase/migrations/`), seed data (`supabase/seed.sql`), and Edge Functions (`supabase/functions/`).
- **Sources of truth:**
  - Domain constants & economy: `packages/shared/src/constants/` (`categories.ts`, `badges.ts`, `quest.ts`, `economy.ts`)
  - Validation & state machine: `packages/shared/src/schemas/quest.ts`, `packages/shared/src/utils/` (`state-machine.ts`, `xp.ts`, `timer.ts`)
  - Database schema & types: `supabase/migrations/` and `packages/shared/src/types/database.ts`
- **Dual storage mode (Supabase + Local Demo Store):** `apps/web/src/lib/demo-*.ts` (`demo-auth`, `demo-store`, `demo-quests-store`, `demo-wallet`, `demo-notifications`, `admin-store`, `support-chat-store`) supports local/demo execution backed by `.demo-*.json`. When modifying auth, quests, wallet, notifications, or admin features on web, check whether both Supabase and demo paths need to stay aligned.
- **Credits, Escrow & PayMongo:**
  - Credit balances and escrow holds/releases/refunds must remain atomic via `SECURITY DEFINER` Postgres RPCs in Supabase, never client-mutated.
  - Real-money Treat Credit top-ups use PayMongo (`apps/web/src/lib/paymongo.ts` and `apps/web/src/app/api/payments/`). Always verify `Paymongo-Signature` on webhooks and compute amounts server-side from `PAYMONGO_TOPUP_PACKAGES`.
- **Auth, Middleware & Security:**
  - `apps/web/src/middleware.ts` refreshes Supabase sessions.
  - Protect admin and mutating API routes with `apps/web/src/lib/admin-auth.ts`, `apps/web/src/lib/rate-limit.ts`, and Zod validation.
  - Never expose `SUPABASE_SERVICE_ROLE_KEY`, `PAYMONGO_SECRET_KEY`, or `PAYMONGO_WEBHOOK_SECRET` to client bundles.
- **Web vs. Mobile scope:** Web currently owns the full feature surface (quests, wallet, rewards, support, admin, moderation, API routes). Mobile currently covers core tabs (`index`, `post`, `leaderboard`, `profile`), `auth`, and `quest/[id]`. Do not assume parity unless building for both.

---

## 4. Local Dev, Migrations & Verification

- **Package manager:** Always use `pnpm` (never `npm`).
- **Shared package build:** Before running `pnpm dev:web` (or if `@sidequest/shared` cannot be resolved), build it via `pnpm --filter @sidequest/shared build` (or run `pnpm dev`). If Next.js still caches a stale resolution, delete `apps/web/.next` and restart.
- **Environment variables:** Follow `.env.example` (`NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`, `PAYMONGO_*` for web; `EXPO_PUBLIC_SUPABASE_*` for mobile). Never commit `.env*` or `.demo-*.json` files.
- **SQL migrations:** Always add new, additive migrations with a strictly increasing numeric prefix (check `supabase/migrations/` first to avoid prefix collisions like the existing dual `0002_` files). Update `packages/shared/src/types/database.ts` whenever schema changes.
- **Verification checks:** Run relevant checks after edits (`pnpm typecheck`, `pnpm build`, `pnpm lint`, `pnpm test`). Note current coverage limits:
  - `pnpm test` runs Vitest in `@sidequest/shared` only.
  - `@sidequest/mobile` `build` and `lint` scripts currently run `tsc --noEmit` only.
- **Auto-push to `main`:** After completing requested code changes and verifying checks pass (`pnpm typecheck`, `pnpm build`, `pnpm lint`, `pnpm test`), stage all relevant modified/new files (never `.env*`, `.demo-*.json`, or scratch files), commit with a concise conventional commit message, and push directly to `origin main`.
