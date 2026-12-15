# SideQuest

Peer-to-peer skill-sharing and micro-gig platform (Web + Mobile + Supabase).  
See [GEMINI.md](./GEMINI.md) for the complete product specification, database design, and engineering conventions.

## Workspace Structure

- `apps/web` — Next.js (App Router) + Tailwind CSS + shadcn/ui-style components
- `apps/mobile` — Expo (Expo Router) + React Native + NativeWind
- `packages/shared` — Shared TypeScript types, Zod schemas, quest state machine, XP/timer utils
- `supabase/` — PostgreSQL migrations, RLS policies, atomic credit escrow RPCs, and seed data

## Quick Start

1. Install dependencies:
   ```sh
   pnpm install
   ```
2. Copy `.env.example` values into:
   - `apps/web/.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)
   - `apps/mobile/.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`)
   *(Without Supabase env vars, both apps gracefully run in Demo Mode using sample quests.)*
3. Apply `supabase/migrations/0001_initial_schema.sql` and `supabase/seed.sql` in your Supabase project.
4. Run checks or start development:
   ```sh
   pnpm test
   pnpm typecheck
   pnpm lint
   pnpm build
   pnpm dev:web
   pnpm dev:mobile
   ```
