# Fellow — project snapshot (2026-12-05)

Self-contained snapshot for a research/planning session that cannot see the code. Unknowns are marked [VERIFY].

## Rename status (2026-12-13)
Repo renamed to `roipadan1-design/fellow`, PR #32 merged. Open items: `docs/OWNER_TASKS.md`, last section.

## Pivot (2026-12-13)
Read `docs/PIVOT.md` first. It overrides the purpose and plans below where they differ.

2026-12-14: structure C ("what's on in the city", Tel Aviv) approved; spec in `docs/specs/SPEC_C_whats_on.md`. Phase 0 is Task 24 on branch `task/24-tlv-alive` (not merged).

## Purpose
Career operating system for contemporary dance, performance and experimental-sound artists (European, Mediterranean, East-Asian scenes): a curated hub of open calls, residencies, funding, events, curators and organisations, with fit scoring and a "Circuit" (trip radar) view. The public name is "Fellow." (formerly "Cue Radar"); the live domain is still `cue-radar.vercel.app`.

## Current state
- Next.js 15 (App Router, React 19), Tailwind v4, TypeScript, Zod. Supabase Postgres + Auth (Google, Apple, email/password). English-only UI, mobile-first (~390px).
- Last commit on `main`: 2026-11-25 (PR #31, owner rules + roadmap refresh). 133 commits.
- Pilot geography: Israel (decided 2026-09-18), then a Japan pilot (Tokyo/Kyoto) loaded 2026-10-19/20 directly into the live DB and the master Google Sheet via the `*.sql` files in the repo root.
- Dark UI, accent lavender `#B39DFF`. Hard rule: no yellow-family colours anywhere (AGENTS.md rule 11); colours only from CSS variables (one documented exception: OG-image routes).

## Architecture and main files
```
Google Sheet (master, "Fellow_Master_Database_v2")
  -> GitHub Action data_sync.yml (every 6h) -> scripts/sync_sheet_to_supabase.py
  -> Supabase Postgres (curated tables are read-only for the app; hub_feed view)
  -> Next.js Server Components + RLS
```
- `app/` routes: hub, circuit, discover, events, opportunities, curators, sources, profile, saved, signin/signup, privacy, demo, dev, `a/[handle]` (public artist page), api.
- `lib/`: `fit.ts` (fit score + informational eligibility), `hub.ts`, `effort.ts`, `ics.ts`, `markets.ts`, `labels.ts`, `schemas/`, `supabase/`.
- `supabase/migrations/` additive only (latest: 0014 contact routes). `scripts/` Python sync + offline validator tests.
- Docs of record: `docs/HANDOFF_V3.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/OWNER_TASKS.md`, `AGENTS.md`, `docs/tasks/TASK_NN_*.md`.

## What works
- Hub with filters (No-fee, Funded), fit score, trust/verification stamps, ICS export, save, auth, OG images, curator and organisation pages with contact routes.
- `npm run lint` clean (checked 2026-12-05). Python sync validator tests: 12 passed (`python -m pytest scripts`).

## Half-built / open
- Sheet -> DB sync workflow: secrets are empty, so the scheduled run fails. Contact columns (0014) and the v2 tabs are handled on the Task 24 branch; migration 0015 (`sync_runs`) is applied live.
- Trip Radar/Circuit event sources only partly loaded; email/phone contact data not yet delivered by research.
- Landing/nav copy: "Explore the city" wording still pending owner decision; 404 and Hub still use old wording.
- Phases P3-P7 of the product plan (pipeline, peer calls, intros, weekly digest; task numbers 15-18 reserved) not started.
- CI "no yellow" check from old PR #4 was not ported.

## Known bugs / risks
- `data_sync.yml` failing for lack of secrets (see above).
- Public repo: contains the feedback e-mail and Firebase web config (`firebase-applet-config.json`, public-by-design client key) in history; no private secrets found (see secrets report).

## Branches (remote)
`main` plus 19 feature/docs branches; 16 already merged into main. Not merged: `roipadan1-design-patch-2/3/4` (Sept 15 stray GitHub web edits: accent colours, no-yellow guideline, uploads) and `task/brand-and-visual-polish` (Task 07 variant, also kept locally as `archive/task07-brand-variant`). 7 local `archive/agent-*` branches hold WIP leftovers from agent worktrees (2026-11-25), local only.

## Hosting / deploy
- Vercel (project linked via `.vercel/`; Git-connected auto-deploy to production) [VERIFY production URL and branch settings].
- Supabase project (database + auth). Env vars live in Vercel and `.env.local`; template in `.env.example`.
- CI (`ci.yml`): `npm ci`, lint, build with placeholder env, plus repo guardrails.

## Last 5 decisions (from docs/DECISIONS.md)
1. 2026-10-20 Copy v3: nav "Explore" renamed "Around"; shorter lead line.
2. 2026-10-20 Hero rewritten to owner wording ("Art. Culture. Creation. Production..." later adjusted); brackets removed from the wordmark.
3. 2026-10-20 Contact routes: migration 0014, all public contact links on org and curator pages.
4. 2026-10-19 Added the no-yellow rule to AGENTS.md; deleted duplicate `sync.yml`, kept `data_sync.yml`.
5. 2026-09-18 Pilot narrowed to Israel, English-only UI permanent, content broadened to "what's on in the city".

## Constraints
Windows 11 dev machine; this repo is the source of truth (see `CODE PROJECTS\WORKFLOW.md`). Owner talks Hebrew; code/docs English.
