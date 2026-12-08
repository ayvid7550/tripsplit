# TripSplit

A collaborative group trip planner with multi-stop routes and smart expense
settlement. Plan the route, track shared expenses as the trip progresses, and
get a fair, minimal-transaction settlement at the end — including friends who
join late or leave early.

Built for the **GDG IIT Patna × Hack2Skill "TripSplit" hackathon** —
[problem statement](TripSplit_PromptWarsPS_GDG.pdf).

## Live demo

- **App:** https://tripsplit-sage-three.vercel.app
- **Demo:** https://tripsplit-sage-three.vercel.app/demo (private per-browser clone of the Rajasthan Trip)
- **Source:** https://github.com/ayvid7550/tripsplit
- **Demo video:** https://youtu.be/ebIlc2auE6M

No signup needed — open the demo (or create a trip) and you're the admin of that
trip. Data persists to Supabase.

## Overview

Group trips are fun to plan and painful to settle. TripSplit solves both halves
in one app:

- **Plan** — a route with an origin, a destination, and any number of
  intermediate stops, each with a travel mode between consecutive stops.
- **Collaborate** — invite people with a shareable join code. Anyone can join an
  ongoing trip at any time, and anyone can be marked as having left.
- **Track** — log shared expenses in a few taps, with equal or exact splits.
- **Settle** — end-of-trip analysis (total cost, per-person spend, category and
  day-wise charts, paid-vs-consumed) plus a debt-simplified settlement plan that
  reduces the number of payments.

### Requirement coverage

| Problem-statement area | Implemented |
| --- | --- |
| **4.1 Trip creation** | Name, origin, destination, dates, base currency; creator becomes Trip Admin; invite by join code/link/QR; members join any time with a recorded join time; leave time; Admin/Member roles. |
| **4.2 Multi-stop routes** | Origin + destination + any number of intermediate stops; add/edit/delete/reorder, including inserting mid-route; per-leg travel mode (car/cab, bus, train, flight, bike, walking); per-stop arrival/departure/stay/notes; group-wide sync. |
| **4.3 Expense tracking** | Title, amount, category, date, one payer, selected participants; equal or exact splits; late-joiner/early-leaver rules with explicit overrides; fixed/inherent costs; integer-cent rounding that always reconciles. |
| **4.4 Live balances** | Per-person paid / share / running net balance on the Expenses tab, plus a balance-over-time chart on Analysis. |
| **4.5 Analysis & settlement** | Total cost, per-person spend, category donut, day-wise spend, paid-vs-consumed, and a who-pays-whom plan with debt simplification. |
| **4.6 Frontend & UX** | Mobile-first responsive UI, bottom nav + FAB, loading progress/skeletons, empty states, friendly errors, fast expense entry, inline route editing. |
| **4.7 Deployment** | Live on Vercel with Supabase Postgres; public GitHub repo with setup, env docs, screenshots, and this README. |

## Features

### Core (must-have)

- **Trip & group management** — create a trip (name, origin, destination, dates,
  base currency), join via code, record join date/time, mark members as left,
  and manage roles (Trip Admin vs Member). No accounts: a signed per-browser
  session cookie scopes the trips list to the trips that browser created or
  joined, so test/private trips do not leak to other devices. Share a trip with
  its join code or link to open it elsewhere.
- **Multi-stop route planning** — add, remove, edit, and reorder stops, and pick
  a travel mode for every leg (car/cab, bus, train, flight, bike/two-wheeler,
  walking). Each stop can carry arrival/departure times, stay duration, and
  notes. Legs are reconciled automatically when the route changes.
- **Expense tracking** — title, amount, category (stay, food, transport,
  activities, shopping, other), date, who paid, and who it is split among, with
  **equal** or **exact** split types.
- **Late-joiner / early-leaver rule** — a member is only auto-included in
  expenses dated on/after their join date (and excluded after they leave). Admins
  can explicitly include or exclude anyone per expense.
- **Exact rounding** — split amounts always sum exactly to the expense total.
- **Live balances** — each person's running net balance at any point.
- **End-of-trip analysis & settlement** — total cost, per-person spend,
  category-wise breakdown, day-wise trend, balance-over-time and cumulative-spend
  charts, paid-vs-consumed, and an exact minimum-transaction plan for up to
  12 non-zero balances (deterministic greedy fallback above that).

### Extra features

All of the following are live on the deployed site.

- **Deterministic integer-cents money** — all amounts are integer cents
  end-to-end; no floating-point money math anywhere.
- **UPI settlement links** — each member can save a UPI ID (e.g. `name@bank`).
  On an INR trip, every settlement row with a known creditor UPI ID gets a
  "Pay via UPI" deep link (`upi://pay`) that opens the phone's UPI app with the
  payee, amount, and note prefilled. Amounts come from the same integer-cents
  money helper, never floats.
- **Settlement progress tracking** — mark each planned payment as paid
  ("Paid ✓") and see a "x of y payments settled" progress bar. This is tracking
  only; balances and the debt-simplified plan stay derived from the expenses.
- **AI stop suggestions (optional)** — every stop has a compact "✨ Suggest"
  button that asks an LLM for 3 places to visit and 2 local foods. Suggestions
  only: the model is never given, asked for, or trusted with money. Enabled by
  `GEMINI_API_KEY` (preferred) or `OPENAI_API_KEY`; calls are time-boxed (~8s)
  and fail gracefully. With no key, the UI shows a friendly "not configured"
  message instead. To protect a shared free-tier key, suggestions are
  rate-limited (per-browser interval + daily cap, per-IP burst, global
  hourly/daily ceilings) and cached per browser for 24 hours.
- **Email settlement (optional)** — members can optionally save an email when
  joining (or edit it on the trip page). On the analysis page, "Email settlement
  to me" sends a plain-text summary (trip name, total, and each "X pays Y ₹…"
  payment) via Resend. The body is built from the already-computed,
  deterministic settlement using the integer-cents money formatter — Resend never
  computes money. Enabled by `RESEND_API_KEY` (plus an optional `RESEND_FROM`);
  with no key or no email the UI explains how to enable it.
- **Activity timeline** — an Activity tab derives a newest-first feed from
  existing timestamps (trip created, members joined/left, stops added, expenses
  added) with per-event icons and relative + absolute times. No extra schema and
  no money math: it reads the timestamps already on each record.
- **Refresh-based sync, no public database client** — every Server Action
  revalidates the affected pages, and navigating/refreshing always reads the
  latest data. The browser ships no Supabase client or anon key, so trip data,
  join codes, emails and UPI IDs are never exposed through the public REST API.
  (Real-time push was removed deliberately; refresh-based sync is the supported
  minimum.)
- **Route map** — the Route tab plots the stops on an interactive
  Leaflet + OpenStreetMap map (no API key) with numbered markers and a polyline
  in route order. Stop names are geocoded client-side via Nominatim with caching
  and graceful failure: unresolved stops are listed instead of blocking the
  page. Falls back to a plain map placeholder when there are no stops.
- **Expense editing** — edit any logged expense (title, amount, category, date,
  payer, split type, participants, fixed flag) from the expenses list. The add
  form is reused in edit mode, so late-joiner and exact-split validation still
  apply.
- **Concurrent expense merging** — if two people edit the same expense at once,
  independent field changes are merged (e.g. one renames it, the other changes
  the category); same-field conflicts are detected and shown instead of
  silently overwriting someone's change. Route mutations use an atomic
  database function once migration `0007_route_atomicity.sql` is applied.
- **Delete confirmations** — destructive actions (delete expense, delete stop,
  close/reopen trip) ask for confirmation before submitting.
- **Fixed / inherent costs** — mark costs known up front (hotel booking, cab,
  tickets) so they can be entered before the trip.
- **Route leg auto-reconciliation** — inserting or deleting a stop keeps the
  whole group's route consistent (new legs default to car; surviving legs keep
  their mode).
- **Hand-rolled SVG/CSS charts** — no chart library, so no dependency or peer
  issues.
- **Balance-over-time & cumulative-spend charts** — an SVG line chart shows each
  member's running net balance day by day (with a legend), plus how trip spend
  accumulates over the trip.
- **Transparency breakdown** — every paid-vs-consumed row expands to show the
  exact expenses behind a member's balance: title, date, their share, and who
  paid. Derived from the same split logic as settlement, so the numbers always
  agree.
- **Dark mode** — a header toggle switches the whole app between light and dark,
  persists the choice in `localStorage`, and respects `prefers-color-scheme` on
  first load (with an inline script to avoid a flash).
- **Seeded demo trip** — a pre-filled "Rajasthan Trip" (Delhi → Jaipur →
  Pushkar → Udaipur) with a late joiner, so evaluators can explore everything
  immediately.
- **Responsive, mobile-first UI** — a clean Tailwind design that works on
  phones (where trip members actually are).

## Screenshots

| Home | Trip overview |
| --- | --- |
| ![Home page](docs/screenshots/home.png) | ![Trip overview with invite + members](docs/screenshots/trip.png) |

| Route + map | Expenses & live balances |
| --- | --- |
| ![Multi-stop route with map](docs/screenshots/route.png) | ![Expense tracking with live balances](docs/screenshots/expenses.png) |

![End-of-trip analysis and settlement](docs/screenshots/analysis.png)

## Tech stack

- **Next.js 16.5** (App Router, React 19, TypeScript) — Server Components for
  reads, Server Actions for writes.
- **Tailwind CSS 4** — styling (no `tailwind.config.js`).
- **Leaflet + OpenStreetMap** — route map, with Nominatim geocoding (no API
  key). Loaded client-side only.
- **Supabase** (Postgres) — persistence. No Supabase Auth: identity is a signed
  anonymous per-browser cookie. All reads and writes go through the server-side
  service role; the anon key has no table access and is not shipped to the
  browser.
- **Vitest** — unit tests for the pure money/split/settlement logic.
- **npm** — package manager.
- **Vercel** — hosting for the Next.js app (Server Actions run as Vercel
  Functions); **Supabase** hosts the Postgres database.

## Architecture

```
Browser
  └─ Next.js App Router (Vercel)
       ├─ Server Components  → read pages
       ├─ Server Actions     → validated writes
       └─ DataBackend
            ├─ Supabase Postgres               → production/live
            └─ In-memory store                 → zero-config local/demo
```

- No separate Express/Node backend: reads and writes go through Next.js Server
  Components and Server Actions.
- All money, route, late-joiner and settlement logic lives in pure modules under
  `src/lib/` and is unit-tested with Vitest.
- The same `DataBackend` interface powers the in-memory store and Supabase, so
  local development and the deployed app share one code path.

## Setup

Requirements: Node.js 22+ (developed on 22.x) and npm.

```bash
npm install
npm run dev          # http://localhost:3000
```

The app runs out of the box against an **in-memory data backend** seeded with a
demo trip. Open <http://localhost:3000/demo> to explore it (this route resolves
the demo by join code, so it works on both the in-memory and Supabase backends).

### Scripts

| Command             | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Start the dev server                           |
| `npm run build`     | Production build (type-safe)                   |
| `npm run start`     | Serve the production build                     |
| `npm test`          | Run the unit tests (Vitest)                    |
| `npm run lint`      | ESLint                                         |

## Environment variables

Copy `.env.example` to `.env.local` and fill in values as needed. The only
variable that matters locally is:

| Variable          | Description                                              | Default   |
| ----------------- | -------------------------------------------------------- | --------- |
| `DATA_BACKEND`    | `"memory"` (default) or `"supabase"`                     | `memory`  |

Supabase variables are used when `DATA_BACKEND=supabase` (persistence). Only
server-side values are needed; the app does not use a browser-side Supabase
client, so no `NEXT_PUBLIC_*` database keys are required:

| Variable                     | Description                                |
| ---------------------------- | ------------------------------------------ |
| `SUPABASE_URL`               | Supabase project URL (server-only)         |
| `SUPABASE_SERVICE_ROLE_KEY`  | Service-role key (**never expose publicly**) |
| `SESSION_SECRET`             | HMAC secret for the signed session cookie (set in production) |
| `DATABASE_URL`               | Optional direct Postgres URL for migration tooling |

Optional integrations are env-gated and fail gracefully — the app works with
none of them set:

| Variable           | Description                                                        |
| ------------------ | ------------------------------------------------------------------ |
| `GEMINI_API_KEY`   | Enables per-stop AI suggestions (preferred provider)               |
| `OPENAI_API_KEY`   | Enables per-stop AI suggestions when Gemini is not configured      |
| `RESEND_API_KEY`   | Enables "email settlement to me" via Resend                         |
| `RESEND_FROM`      | Verified sender for settlement emails (default `TripSplit <onboarding@resend.dev>`) |

The AI suggestion feature and the settlement email are optional. The LLM never
computes money; the settlement email body is formatted from the deterministic
integer-cents settlement before it reaches Resend.

See `.env.example` for the full list, including optional AI rate-limit knobs
(`AI_*`) and deployment tooling. Secrets are never committed: `.env.example` is
committed; `.env.local` and real values are gitignored.

> **Live deployment:** the app is hosted on **Vercel** (Next.js Server Actions)
> with **Supabase Postgres** as the database, and the demo trip is seeded via
> `supabase/seed_demo.sql`. To run against Supabase yourself, apply the
> migrations in order (`0001`–`0008`) and set `DATA_BACKEND=supabase` plus the
> Supabase server keys; otherwise it falls back to the in-memory backend.
>
> **Important — apply the security/route migrations on the live project:**
> `0006_security.sql` revokes public writes, `0008_lock_down_reads.sql` revokes
> public SELECT as well (so the anon key cannot read trips, join codes, emails
> or UPI IDs), and `0007_route_atomicity.sql` adds unique route constraints and
> the atomic add/delete/reorder functions. Run all three in the Supabase SQL
> editor (or `supabase db push`) before evaluating the live site.
>
> `0003_extras.sql` adds the UPI + settlement-progress columns,
> `0004_realtime.sql` is a retained historical publication migration (the app
> no longer uses browser-side Realtime), and `0005_member_email.sql` adds the
> optional member `email` column.

## How the late-joiner / early-leaver logic works

Every member stores a `joined_at` time (and an optional `left_at`). When an
expense with date `D` is split, a member is **auto-included** iff:

```
joined_at_date <= D
AND (left_at is null OR left_at_date >= D)
AND (
  joined_at_date < D
  OR is_fixed_cost
  OR expense.created_at is unknown
  OR joined_at <= expense.created_at
)
```

The last clause is a **same-day** guard: a member who joins on an earlier day
than an expense is included even if the expense row was recorded before they
joined (important for future-dated trips). A member who joins on the same day is
only included if they had already joined when the expense was recorded. Fixed
costs ignore this guard, so an up-front hotel/cab can include members who join
before the cost date. Dates are compared in **Asia/Kolkata**, so a 02:00 IST
join is treated as that calendar day rather than the previous UTC day.

Anyone on the trip can **exclude** people from a given expense (the “split among
only some people” case). Only the trip admin can **force-include** someone the
join/leave rule excludes (e.g. bring a late joiner into an earlier expense).
Explicit exclusion wins. The new-expense form defaults to today in IST, so a
member who just joined is included when they log current spend; a historical
expense still needs an admin include if they were not there on that date.

This logic lives in `src/lib/lateJoiners.ts` as pure, unit-tested functions
(no DB/UI imports).

## How the settlement logic works

Settlement is deterministic integer-cents code in `src/lib/settlement.ts`:

1. **Split resolution** — for each expense, compute each participant's share
   (`equal` via `equalSplit`, `exact` via `exactSplit`), applying the
   late-joiner rule.
2. **Net balances** — `net = total_paid − total_consumed` for every member.
   A positive net means the member is owed money; negative means they owe.
3. **Minimize transactions** — for up to 12 non-zero balances the app computes
   the exact minimum by partitioning the balances into the maximum number of
   zero-sum groups, then settling each group (a group of `k` people needs `k-1`
   payments). Circular debts (A→B→C→A) collapse. Above 12 non-zero balances it
   falls back to a deterministic greedy largest-creditor/largest-debtor plan,
   which always uses at most `n − 1` payments. The exact minimum transaction
   count is NP-hard in general; the fallback keeps the app responsive for very
   large groups.

Equal-split rounding: `base = floor(total / n)`, `remainder = total − base·n`;
the first `remainder` people get `base + 1`, the rest get `base`, so shares
always sum exactly to the total. Remainder cents are deterministic (member
order), not random.

All money is stored as integer cents (`src/lib/money.ts`); currency strings like
`"1234.56"` are parsed without floats.

## Edge cases handled

| Scenario | Behaviour |
| --- | --- |
| Person joins mid-trip | Auto-included only in expenses dated on/after their join date and recorded after they joined; earlier expenses are excluded unless an Admin explicitly includes them. |
| Person leaves early | Excluded from expenses after their leave date; earlier expenses remain theirs. |
| Expense split among only some people | Only the selected participants get a share; everyone else has a ₹0 share. |
| Payer is also in the split | Their own share is subtracted in `paid − consumed`; no self-payment is generated. |
| Amounts don't divide evenly | Integer-cent remainder is distributed one paisa at a time; shares always sum exactly to the total. |
| Circular debts | Net balances are computed first, so cycles cancel; the plan only creates debtor→creditor payments. |
| Two people edit at once | Field-level three-way merge: different fields combine; same-field conflicts are surfaced instead of silently overwritten. |
| Stop added between existing stops | Position is preserved, legs are reconciled, and the new order is shared with the group. |
| Travel mode changed | Saved for that leg and shown for that journey; other legs keep their own modes. |

## Security & privacy

- **Anonymous identity, no accounts:** an HMAC-signed `ts_session` cookie maps
  trip IDs to member IDs. No passwords or personal accounts are stored.
- **Server-only secrets:** the Supabase service-role key is read only on the
  server and is never exposed via `NEXT_PUBLIC_*`.
- **No public database reads:** after `0006_security.sql` and
  `0008_lock_down_reads.sql`, the anon/authenticated roles have no table access
  at all. Join codes, member emails and UPI IDs can only be read by the server,
  and every server action checks the signed session cookie.
- **Per-expense ownership:** only the member who paid for an expense (or the
  trip admin) can edit or delete it, and only the payer or an admin can mark
  that settlement payment paid/unpaid. Guests and other members see no controls.
- **Join-attempt limit:** join attempts are capped per IP (60/minute and
  200/hour) using the same in-memory sliding-window limiter as the AI feature.
  This is a cheap brute-force deterrent, not a durable WAF.
- **Money never touches an LLM:** all splits, balances and settlement amounts are
  deterministic integer-cents code; AI suggestions are informational only.
- **Optional integrations are fail-soft:** AI, email and map/geocoding features
  are env-gated, time-boxed, and degrade gracefully; the core app works without
  them. AI suggestions are rate-limited and cached to protect a shared free-tier
  key.
- **No secrets in git:** `.env.local` is gitignored; only `.env.example`
  placeholders are committed.

## Known limitations

- **No accounts:** the trips list is scoped to the browser's signed session
  cookie. On a new device, open the trip via its join code/link; clearing cookies
  loses the shortcut, not the trip data.
- **Demo sandboxes:** `/demo` creates a private per-browser clone; clones are
  hidden from the trips list and the canonical demo stays pristine.
- **Sync is refresh-based:** changes appear on navigation/refresh or after a
  Server Action; there is no push channel. This is deliberate — keeping the
  public REST API closed is more important than live updates for this app.
- **Rate-limit memory:** per-IP/global AI ceilings and the join-attempt cap are
  in-memory per server instance and reset on a cold start; the per-browser AI
  cookie limits persist. A durable edge/WAF limiter would be the next step.
- **Settlement size:** exact minimum settlement is computed for up to 12
  non-zero balances; larger groups use the deterministic greedy fallback
  (always ≤ `n − 1` payments).
- **Route atomicity:** the atomic route functions and unique constraints are in
  `0007_route_atomicity.sql`; until that migration is applied the backend falls
  back to the sequential path (functional, but not fully concurrency-safe).
- **Rounding fairness:** equal-split remainder cents are deterministic and go to
  the first participants in member order. Totals are always exact; the
  distribution of the extra paisa is a known fairness simplification.
- **Optional providers:** AI/email/map features need their keys/network; without
  them the app shows a friendly message and the core flow continues.

## How to test the Section 5 scenarios

1. **Anonymous read-only:** open a trip URL in a fresh browser profile (no
   cookie). Admin/member controls are hidden and add/edit/delete actions are
   rejected server-side. `/demo` still signs you in as the sandbox admin.
2. **Locked database:** with the anon key, `SELECT`, `PATCH` and `DELETE` to
   `/rest/v1/*` are all denied after `0006_security.sql` and
   `0008_lock_down_reads.sql`. The app still works because every query uses the
   server-only service role.
3. **Late joiner:** create/edit a trip; add a member with **Joined on = Day 4**;
   add an expense dated Day 2 and one dated Day 5. The Day 2 expense excludes
   them; Day 5 includes them.
4. **Early leaver:** in the member row, set **Left on = Day 3** (admin only).
   A Day 4 expense excludes them; Day 2 still includes them.
5. **Fixed cost:** enter a hotel before other members join, then add members
   with join dates on/before the hotel date. The fixed cost includes them;
   normal expenses recorded before their join still exclude them.
6. **Partial/exact split:** as a regular **member** (join with a second
   browser/profile), uncheck a participant on an equal split — this must save,
   because excluding people is allowed to everyone. Use exact amounts for a
   custom split. ₹100 split 3 ways renders 33.34 + 33.33 + 33.33. Only
   force-adding someone the join-date rule excludes is admin-only.
7. **Circular debts:** have A pay for B+C, B pay for A+C, and C pay for A+B;
   balances net to zero and the settlement shows no payments.
8. **Concurrent edits:** in two browsers edit the same expense — different
   fields merge; same-field changes show a conflict. After migration `0007`,
   two simultaneous stop inserts keep unique, dense order.
9. **Mid-route stop / mode:** insert a stop after an intermediate stop, then
   change that leg's travel mode; both persist for all viewers.
10. **Closed trip:** close the trip as admin; adding an expense, member or stop
    is rejected until the admin reopens it. Marking settlement payments still
    works.
11. **Gate:** `npx tsc --noEmit && npm run lint && npm test && DATA_BACKEND=memory npm run build`.

## Development notes

- Scaffolded with `create-next-app` (Next.js 16) and standard open-source
  libraries: Tailwind CSS 4, Supabase JS, Leaflet/OpenStreetMap, `qrcode`, and
  Vitest.
- AI-assisted development was used during the one-day hackathon. All money,
  split, balance and settlement logic is deterministic integer-cents code and
  covered by unit tests; an LLM is never used for money.

## Project structure

```
src/lib/types.ts            # Trip, Member, Stop, Leg, Expense, settlement types
src/lib/money.ts            # integer-cents parse/format helpers
src/lib/splits.ts           # equal + exact split computation
src/lib/lateJoiners.ts      # membership-at-date + auto include/exclude
src/lib/settlement.ts       # net balances + minimized transactions
src/lib/analytics.ts        # running-balance series + per-member breakdowns
src/lib/settlementProgress.ts # paid-payment keys + progress helpers
src/lib/upi.ts              # UPI deep-link builder (INR only)
src/lib/email.ts            # pure settlement-email body formatter
src/lib/ai.ts               # LLM prompt builder + env-gated provider client
src/lib/legs.ts             # route-leg reconciliation
src/lib/labels.ts           # display labels/formatting
src/lib/activity.ts         # activity feed derived from record timestamps
src/lib/store/              # DataBackend (memory + supabase) + selector
src/lib/__tests__/          # Vitest tests for the pure logic
src/app/                    # App Router pages + Server Actions
supabase/migrations/        # Postgres schema + RLS (for later provisioning)
```

## Demo trip

Open **`/demo`** (https://tripsplit-sage-three.vercel.app/demo) to get a private
**`Rajasthan Trip (demo)`** clone, signed in as its admin. Edits stay in that
browser's clone; the canonical **Rajasthan Trip** (join code `RAJ123`) and other
devices are untouched, and demo clones are hidden from the trips list. The clone
has Delhi → Jaipur → Pushkar → Udaipur (Day 1–6) with Aman (admin), Riya, Karan,
and Neha (who joins on Day 4). It includes a hotel booking, a cab, a dinner, a
scooter rental, and a city tour, so the late-joiner rule and settlement are
immediately demonstrable. The demo is seeded in Supabase by
`supabase/seed_demo.sql`, and the in-memory backend seeds it on first run.

## Testing

```bash
npm test
```

The test suite covers: integer-cents parsing/formatting, equal-split exact
rounding, exact split (including rejection on mismatch), late-joiner inclusion,
early-leaver exclusion, partial splits, payer-also-in-split (no self-payment),
circular-debt minimization, analytics (cumulative spend, running balances ending
at final nets, late-joiner timing, transparency breakdown), UPI deep-link
building (including encoding and INR/amount guards), settlement progress key
toggling, the activity feed (ordering, deterministic ties, empty trips, the
left-member note), AI suggestion prompt construction + provider selection
(including the no-key fallback), settlement-email formatting + email validation,
member email defaults/updates, and the full store CRUD + demo seed invariants.

Current suite: **158 tests across 18 files**. Full gate:

```bash
npx tsc --noEmit
npm run lint
npm test
DATA_BACKEND=memory npm run build
```
