# SideQuest — Project Blueprint & Engineering Guide

> **Purpose:** This document is the single source of truth for **SideQuest**, capturing all product requirements, architectural decisions, tech stack choices, database design, and monorepo conventions required **before** scaffolding the codebase in `c:\SideQuest`.

---

## 1. Product Overview

**SideQuest** is a peer-to-peer skill-sharing and micro-gig platform (campus-friendly, open community) where users can post or accept any skill, favor, or everyday mini-mission—from Mobile Legends rank boosting and homework tutoring to 15-minute micro-fixes and silly/fun tasks.

### Core Design Principles
- **Approachable & Playful:** Frame everyday favors and skills as fun "quests" with friendly, zero-jargon UX.
- **Trust & Safety First:** Hybrid identity verification ("Campus Verified" badge), in-app-only chat ("Safe Talk Box"), escrowed rewards ("Hold-the-Treat Jar"), and a one-tap emergency freeze/report button ("Help-Me-Now").
- **Web + Mobile Parity:** Accessible instantly via web browser (`Next.js`) and natively on iOS/Android (`Expo / React Native`) backed by a single unified `Supabase` backend.
- **Free-Tier Friendly MVP:** Designed to run cleanly on free tiers (`Vercel`, `Expo EAS`, `Supabase Cloud`) with zero real-money payment gateway / KYC overhead in v1.

---

## 2. Locked-In Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| **Monorepo** | `pnpm` workspaces + **Turborepo** | Fast workspace linking, shared task pipeline (`dev`, `build`, `lint`, `typecheck`) |
| **Language** | **TypeScript** (strict mode) | End-to-end type safety across web, mobile, and shared schemas |
| **Web App (`apps/web`)** | **Next.js** (App Router) | SSR/RSC support, responsive mobile-first web experience |
| **Web UI / Styling** | **Tailwind CSS** + **shadcn/ui** | Utility-first styling + accessible composable components |
| **Mobile App (`apps/mobile`)** | **Expo** + **React Native** + **Expo Router** | File-based routing matching Next.js mental model; iOS & Android |
| **Mobile UI / Styling** | **NativeWind** | Shared Tailwind CSS mental model across web and mobile |
| **Shared Logic (`packages/shared`)** | TypeScript + **Zod** | Single source of truth for DB types, Zod forms/DTOs, state machines, constants |
| **Backend & Database** | **Supabase** (PostgreSQL) | Relational DB, Row-Level Security (RLS), Auth, Realtime, Storage |
| **Hosting** | **Vercel** (Web) + **Expo EAS** (Mobile) + **Supabase Cloud** | Standard managed cloud deployment |

---

## 3. Target Repository Structure

When scaffolding `c:\SideQuest`, create the following monorepo layout:

```text
SideQuest/
├── GEMINI.md                    # This project guide
├── package.json                 # Root workspace scripts & devDependencies (turbo, prettier, etc.)
├── pnpm-workspace.yaml          # Workspace packages: apps/*, packages/*
├── turbo.json                   # Turborepo task graph (build, dev, lint, typecheck)
├── tsconfig.base.json           # Shared strict TypeScript compiler options
├── .gitignore
├── .env.example                 # Documented environment variables
├── apps/
│   ├── web/                     # Next.js (App Router) + Tailwind CSS + shadcn/ui
│   │   ├── src/
│   │   │   ├── app/             # App Router pages & layouts
│   │   │   ├── components/      # Web UI components + shadcn/ui
│   │   │   └── lib/             # Supabase SSR/browser clients
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── mobile/                  # Expo (Expo Router) + NativeWind
│       ├── app/                 # Expo Router screens
│       ├── components/          # React Native components
│       ├── lib/                 # Supabase mobile client (AsyncStorage/SecureStore)
│       ├── app.json
│       ├── package.json
│       └── tsconfig.json
├── packages/
│   └── shared/                  # Shared across apps/web & apps/mobile
│       ├── src/
│       │   ├── constants/       # Quest categories, badge definitions, quest status labels
│       │   ├── schemas/         # Zod validation schemas (quest, application, review, report)
│       │   ├── types/           # TypeScript interfaces & Supabase generated DB types
│       │   ├── utils/           # State machine transitions, XP/level math, timer helpers
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
└── supabase/
    ├── config.toml              # Local Supabase CLI config (optional/ready for local dev)
    ├── migrations/              # Versioned SQL migrations (tables, functions, triggers, RLS)
    └── seed.sql                 # Initial categories, badge definitions, sample dev data
```

---

## 4. Product & MVP Feature Specifications (All 7 Modules)

All 7 modules below are part of the v1 architecture and must be reflected in `packages/shared` and the Supabase schema from day one.

### Module 1: Quest Board & Categories
Users can browse, search, filter, and post quests.
- **Categories:**
  1. `game_buddies` — **Game Buddies** (e.g., Mobile Legends rank boosting, duo/squad teammates, coaching)
  2. `homework_helpers` — **Homework & Brain Helpers** (math explanations, slide cleanup, study review)
  3. `fix_it_everyday` — **Fix-It & Everyday Helpers** (carrying heavy bags, organizing, basic repairs)
  4. `art_music_craft` — **Art, Music & Make-Stuff Friends** (illustrations, video edits, logos, music)
  5. `tech_computer` — **Tech & Computer Helpers** (phone cleanup, app setup, web/coding help)
  6. `tiny_15min_jobs` — **Tiny 15-Minute Jobs** (quick chats, fast advice, micro-fixes)
  7. `help_a_friend_wall` — **Help-a-Friend Wall** (free or low-cost favors for people who are stuck)
  8. `silly_random` — **Silly & Super-Random Gigs** (wake-up reminders, picking a movie, hyping/cheering)
- **Filters:** Category, Reward Type, Campus-Only toggle, Estimated Duration (`<= 15m`, `<= 1h`, `flexible`), Team-Up toggle, Search text.

### Module 2: Pick-Your-Helper Applications
- Helpers browse open quests and submit an application (`quest_applications`) with a short pitch message and optional proposed swap/terms.
- Posters view applicants alongside their **Campus Verified** badge, Level/XP, **Happy-Helper Stickers**, and completed quest count.
- Poster clicks **Pick Helper** (accepts 1 applicant for solo quests, or up to `max_helpers` for Team-Up Quests). Unpicked pending applications automatically close once slots are full.

### Module 3: Team-Up Quests
- Quests support `max_helpers` (default `1`; `2–5` for Team-Up Quests).
- Accepted helpers collaborate together inside the same quest's **Safe Talk Box** chat room.
- On completion, in-app credit rewards and XP are split/awarded to all confirmed helpers in `quest_participants`.

### Module 4: Safe Talk Box & Promise Timer
- **Safe Talk Box:** Quest-scoped real-time chat powered by **Supabase Realtime** (`postgres_changes` / Broadcast on `quest_messages`).
  - Only the quest poster and accepted helpers (or admins on disputed quests) can read/write messages (enforced by RLS).
  - Persistent safety banner reminding users not to share passwords, OTPs, or private home addresses.
- **Promise Timer (Check-In Clock):**
  - Quests define `promised_duration_minutes` (e.g., 15, 30, 60, 120).
  - When the quest transitions to `in_progress`, `started_at` and `due_at` are recorded, powering a live countdown on both web and mobile.
- **Quest State Machine:**
  - `open` → `in_progress` (when required helper(s) are accepted & started)
  - `in_progress` → `pending_confirmation` (helper marks quest complete)
  - `pending_confirmation` → `completed` (poster confirms: *"Yay, the job is finished and happy!"*)
  - `open` / `in_progress` → `cancelled` (cancelled before completion; escrowed credits refunded)
  - `in_progress` / `pending_confirmation` → `disputed` (triggered immediately by **Help-Me-Now** safety button; freezes escrow until moderator resolution)

### Module 5: Hold-the-Treat Jar (Credit Escrow) & Ratings
- **Supported Reward Types (`reward_type`) in v1:**
  1. `skill_swap` — Trade skills/favors without money or points (e.g., *"I'll boost 2 MLBB stars if you help with my Canva slides"*).
  2. `credits` — In-app points/credits ("Treat Jar" tokens). New users start with a starter credit balance (e.g., `100` credits). Posting or starting a credit-backed quest locks `reward_credits` in escrow (`escrow_transactions` with status `held`). Credits release atomically to the helper(s) only upon `completed` confirmation.
  3. `cash_handoff` — Real-world arrangement handled directly between peers (no payment gateway or in-app money processing in v1; clearly marked as peer-to-peer offline agreement).
  4. `free_favor` — Free community help (default for Help-a-Friend Wall).
- **Happy-Helper Stickers & Reviews (`quest_reviews`):**
  - After completion, users exchange star ratings (`1–5`), a short comment, and collectible **Happy-Helper Stickers** (e.g., `shiny_star`, `fast_hands`, `big_brain`, `wholesome_vibes`, `mvp_carry`).

### Module 6: Help-Me-Now Safety Button & Moderation
- **One-Tap Safety Trigger:** Available inside every active quest and Safe Talk Box chat.
- **Immediate Effects:**
  1. Creates a record in `safety_reports` with reason, description, optional screenshot/evidence URL in Supabase Storage, and message/quest reference.
  2. Automatically transitions active quest to `disputed` and freezes any `held` credit escrow.
- **Admin Moderation Queue:** Admin/moderator role (`role = 'admin' | 'moderator'`) can inspect disputed quests, review reported chat logs, release or refund held credits, and warn/suspend abusive accounts.

### Module 7: Level-Up Badges & Neighbor Hero Leaderboard
- **XP & Leveling:** Completing quests awards XP to helpers (and bonus XP for Team-Up Quests, Help-a-Friend Wall, and receiving Happy-Helper Stickers).
- **Level-Up Badges:** Unlocked automatically via database/shared rules:
  - *Campus Verified* (verified `.edu` / school email)
  - *Fast Helper* (completed 5+ Tiny 15-Minute Jobs)
  - *Game Wizard* (completed 5+ Game Buddies quests)
  - *Super Kind Friend* (completed 3+ Help-a-Friend Wall quests)
  - *Team Player* (completed 3+ Team-Up Quests)
  - *Neighbor Hero* (reached Top 3 on a weekly leaderboard)
- **Neighbor Hero of the Week:** Rolling 7-day leaderboard ranking top helpers by weekly XP, quests completed, and stickers earned.

---

## 5. Authentication & Verification ("School or Real-Person Pass")

- **Hybrid Signup:**
  - Anyone can sign up via **Email + Password** or **Google OAuth** via Supabase Auth.
- **Optional Campus Verification:**
  - Users can link/verify a school email (e.g., `.edu`, `.edu.ph`, or configurable university domain allowlist) to earn `is_campus_verified = true`, displaying the **Campus Verified** badge on their profile, applications, and quests.
  - Quests have `is_campus_only` (`boolean`, default `false`). Only `is_campus_verified` users can apply to `is_campus_only = true` quests (enforced by RLS).

---

## 6. Database Schema Blueprint (Supabase PostgreSQL)

Key tables to include in `supabase/migrations/0001_initial_schema.sql`:

1. `profiles`
   - `id` (uuid, PK, references `auth.users.id`)
   - `username` (text, unique), `display_name` (text), `avatar_url` (text), `bio` (text)
   - `role` (`'user' | 'moderator' | 'admin'`, default `'user'`)
   - `is_campus_verified` (boolean, default `false`), `campus_name` (text, nullable), `school_email` (text, nullable)
   - `credits_balance` (integer, default `100`, check `>= 0`)
   - `xp` (integer, default `0`), `level` (integer, default `1`)
   - `quests_completed_count` (integer, default `0`)
   - `is_suspended` (boolean, default `false`)
   - `created_at`, `updated_at`

2. `quests`
   - `id` (uuid, PK)
   - `poster_id` (uuid, references `profiles.id`)
   - `title` (text), `description` (text)
   - `category` (enum/text matching the 8 categories)
   - `reward_type` (`'skill_swap' | 'credits' | 'cash_handoff' | 'free_favor'`)
   - `reward_credits` (integer, default `0`)
   - `reward_details` (text — e.g., swap offer or offline note)
   - `promised_duration_minutes` (integer)
   - `max_helpers` (integer, default `1`, check `>= 1 AND <= 5`)
   - `is_campus_only` (boolean, default `false`)
   - `status` (`'open' | 'in_progress' | 'pending_confirmation' | 'completed' | 'cancelled' | 'disputed'`)
   - `started_at` (timestamptz), `due_at` (timestamptz), `completed_at` (timestamptz)
   - `created_at`, `updated_at`

3. `quest_applications`
   - `id` (uuid, PK)
   - `quest_id` (uuid, references `quests.id`)
   - `applicant_id` (uuid, references `profiles.id`)
   - `pitch` (text)
   - `status` (`'pending' | 'accepted' | 'rejected' | 'withdrawn'`)
   - `created_at`
   - Unique constraint on `(quest_id, applicant_id)`

4. `quest_participants`
   - `id` (uuid, PK)
   - `quest_id` (uuid, references `quests.id`)
   - `helper_id` (uuid, references `profiles.id`)
   - `helper_marked_done` (boolean, default `false`)
   - `joined_at` (timestamptz)
   - Unique constraint on `(quest_id, helper_id)`

5. `quest_messages` (Safe Talk Box)
   - `id` (uuid, PK)
   - `quest_id` (uuid, references `quests.id`)
   - `sender_id` (uuid, references `profiles.id`)
   - `content` (text)
   - `message_type` (`'text' | 'system' | 'safety_alert'`, default `'text'`)
   - `created_at` (timestamptz)

6. `escrow_transactions` (Hold-the-Treat Jar)
   - `id` (uuid, PK)
   - `quest_id` (uuid, references `quests.id`)
   - `payer_id` (uuid, references `profiles.id`)
   - `payee_id` (uuid, references `profiles.id`, nullable while held)
   - `amount` (integer, check `> 0`)
   - `status` (`'held' | 'released' | 'refunded' | 'frozen'`)
   - `created_at`, `resolved_at`

7. `quest_reviews` (Ratings & Happy-Helper Stickers)
   - `id` (uuid, PK)
   - `quest_id` (uuid, references `quests.id`)
   - `reviewer_id` (uuid, references `profiles.id`)
   - `reviewee_id` (uuid, references `profiles.id`)
   - `rating` (integer, check `1..5`)
   - `sticker` (text, nullable)
   - `comment` (text)
   - `created_at`
   - Unique constraint on `(quest_id, reviewer_id, reviewee_id)`

8. `badges` & `user_badges`
   - `badges`: `id` (text PK), `name`, `description`, `icon`, `criteria_key`
   - `user_badges`: `id`, `user_id`, `badge_id`, `awarded_at`, unique `(user_id, badge_id)`

9. `safety_reports` (Help-Me-Now)
   - `id` (uuid, PK)
   - `reporter_id` (uuid, references `profiles.id`)
   - `reported_user_id` (uuid, references `profiles.id`, nullable)
   - `quest_id` (uuid, references `quests.id`, nullable)
   - `message_id` (uuid, references `quest_messages.id`, nullable)
   - `reason` (text), `details` (text), `evidence_url` (text, nullable)
   - `status` (`'open' | 'investigating' | 'resolved' | 'dismissed'`, default `'open'`)
   - `moderator_notes` (text, nullable)
   - `created_at`, `resolved_at`

### Critical Backend Rules (PostgreSQL Functions + RLS)
- **Atomic Credit Operations:** All credit deductions, escrow holds, escrow releases, and refunds MUST run inside `SECURITY DEFINER` Postgres RPC functions (`hold_quest_credits`, `release_quest_escrow`, `refund_quest_escrow`) so clients cannot tamper with `credits_balance`.
- **Strict RLS Policies:**
  - `quest_messages`: Visible and insertable ONLY by `poster_id`, accepted `quest_participants`, or `moderator`/`admin`.
  - `quests`: `is_campus_only = true` quests visible/applicable only when `profiles.is_campus_verified = true` (except to poster & moderators).
  - `safety_reports`: Visible only to `reporter_id` and `moderator`/`admin`.

---

## 7. Environment Variables Contract

Documented in `.env.example` and configured separately for web and mobile:

- **Web (`apps/web/.env.local`):**
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never exposed to client)
- **Mobile (`apps/mobile/.env`):**
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY`

---

## 8. Engineering & Code Conventions

1. **Shared First:** Never duplicate quest categories, status enums, Zod schemas, XP math, or DB types between `apps/web` and `apps/mobile`. Put them in `@sidequest/shared` (`packages/shared`).
2. **Package Naming:**
   - Root: `sidequest`
   - `@sidequest/web` (`apps/web`)
   - `@sidequest/mobile` (`apps/mobile`)
   - `@sidequest/shared` (`packages/shared`)
3. **Validation:** Validate all user inputs on both client and server/DB boundaries using Zod schemas from `@sidequest/shared`.
4. **TypeScript:** `strict: true` across all packages; no `any` escapes unless explicitly justified.
5. **Realtime & Cleanups:** Always unsubscribe Supabase Realtime channels on component unmount (`useEffect` cleanup) in both Next.js and React Native.
6. **Local Dev & Shared Package Build:**
   - Always use `pnpm` (never `npm`) for installing dependencies and running workspace scripts. Run `pnpm install` if `node_modules` is missing.
   - Before running `pnpm dev:web` (or if `Module not found: Can't resolve '@sidequest/shared'` occurs), ensure `@sidequest/shared` is built (`pnpm --filter @sidequest/shared build`) so `packages/shared/dist` exists—or run `pnpm dev` so `tsup --watch` builds it alongside the app.
   - If Next.js still reports `@sidequest/shared` as missing after building it, clear `apps/web/.next` and restart `pnpm dev:web` to purge stale Webpack module-resolution cache.
7. **Responsive & Mobile-First UI/UX:**
   - Every page, modal, card, navigation bar, and interactive control must be designed mobile-first and work cleanly across all screen sizes (small phones `320px–375px`, tablets `768px`, and desktop `1024px+`) with zero unintended horizontal page overflow.
   - Keep toolbars, filter bars, and headers compact: prefer collapsible filter panels, single-line horizontally scrollable chip rows on mobile, and responsive grids/stacks instead of tall multi-row clutter.
   - Ensure touch-friendly tap targets (`>= 40px` height on interactive controls), readable typography without clipping, and clean spacing across both web (`apps/web`) and mobile (`apps/mobile`).
8. **Auto-Push to `main`:**
   - After completing and verifying code changes (typecheck/build/tests passing), automatically commit and push the changes to `origin/main` (never committing `.env*` or local `.demo-*.json` state files) so collaborators and deployments stay in sync.

---

## 9. Next Step: Monorepo Scaffolding Checklist

Before writing feature UIs, execute the scaffold in `c:\SideQuest`:
1. Initialize `pnpm` workspace (`package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `.gitignore`, `.env.example`).
2. Scaffold `packages/shared` with TypeScript + Zod, exporting all 8 categories, badge definitions, quest state machine, and initial schema DTOs.
3. Scaffold `apps/web` with **Next.js (App Router, TypeScript, Tailwind CSS)** + **shadcn/ui** setup + `@supabase/ssr` client helpers + wired `@sidequest/shared`.
4. Scaffold `apps/mobile` with **Expo (Expo Router, TypeScript)** + **NativeWind** + `@supabase/supabase-js` mobile client + Metro config for pnpm monorepo + wired `@sidequest/shared`.
5. Create `supabase/migrations/0001_initial_schema.sql` and `supabase/seed.sql` matching Section 6.
6. Verify `pnpm install`, `pnpm typecheck`, and `pnpm build` / lint pass cleanly from the root.
