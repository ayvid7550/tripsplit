# AGENTS.md

## Project

TripSplit — a collaborative group trip planner (hackathon): multi-stop routes
with per-leg travel modes, shared expense tracking with late-joiner/early-leaver
rules, live balances, and end-of-trip settlement. The authoritative spec is
`TripSplit_PromptWarsPS_GDG.pdf`.

## Stack (locked decisions)

- Next.js (App Router, TypeScript) — frontend + server actions / API routes
- Supabase — Postgres, Auth, Realtime (persistence + auth)
- Tailwind CSS — styling
- Vitest — unit tests for pure logic
- npm — package manager

## Dev commands

- `npm run dev` — dev server (http://localhost:3000)
- `npm run build` / `npm run lint` — production build / ESLint
- `npx vitest run` — unit tests (add an `npm run test` script once set up)
- `supabase start` / `supabase stop` — local Supabase
- `supabase db reset` — apply migrations and reseed local DB

Migrations live in `supabase/migrations/`. They are ordered and must not be
edited concurrently by multiple agents — schema/RLS changes go through a single
migration owner.

Env: local config in `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`). The Supabase service-role key is server-only
and must never be exposed via `NEXT_PUBLIC_*`. Provide a `.env.example`.

## Non-negotiable spec constraints

- Expense and settlement math must be deterministic code, never LLM output. An
  LLM may suggest, but must not calculate money.
- Settlement must minimize the number of transactions (debt simplification).
- Late-joiner rule: a member is only auto-included in expenses dated on/after
  their join time (and excluded after leaving); an admin may explicitly include
  them earlier.
- Split amounts must round so totals always add up exactly to the expense
  total.
- Real-time sync is a bonus; refresh-based sync is the minimum.
- README must cover setup, env vars, how the late-joiner and settlement logic
  work, and the extra features implemented.

## Conventions

- Keep settlement, splitting, and late-joiner math in isolated pure functions
  (no DB/UI imports) so they are unit-testable with Vitest.
- Feature work consumes the schema + TypeScript types; it does not hand-edit
  migrations directly.
