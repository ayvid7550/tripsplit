# AGENTS.md

## Framework (Next.js 16) — read first

This project runs Next.js 16.5 (App Router, React 19, Tailwind 4). It has
breaking changes vs older Next.js — `params`/`searchParams` are async,
`cacheComponents` is enabled in `next.config.ts`, and Tailwind uses the v4
syntax (`@import "tailwindcss"`, no `tailwind.config.js`). Before writing
framework code, read `node_modules/next/dist/docs/` (start at `llms.txt`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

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

## Docs

- `ROADMAP.md` — forward plan, what's blocked on credentials, UI references.
- `AUDIT.md` — code/design review + Section 4/5 requirement checklists.
- `FEATURES.md` — extra-features menu with trade-offs (not yet implemented).
- `REPORT.md` — build history/status.
