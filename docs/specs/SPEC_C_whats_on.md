# SPEC C — "What's on in the city"

Saved from the owner's prompts so later sessions build from the same text.
The Phase 1 prompt is appended below when it arrives.

---

## Phase 0 prompt (received 2026-12-14, verbatim)

You are working in the Fellow repository (Next.js 15 + Supabase + Vercel). The owner, Roi, writes Hebrew: reply to him in Hebrew; code, commits and docs stay in English.

Product direction for this work: structure C, "what's on in the city". The home screen is a board of this week's productions in Tel Aviv. Each production shows who is in it; an artist who finds themselves taps "I'm in this" and the profile is built from those credits. Three tabs: This week (/), People (/people), Me (/me). Opportunities (the existing Hub feed) comes back as a fourth tab in Phase 2, not now.

This message holds Phase 0 only. The Phase 1 prompt (week board + credits on a preview branch) will be sent to you after Phase 0's PR is open.

## 0. Before anything
1. Read, in this order: `CLAUDE.md`, `AGENTS.md`, `docs/PIVOT.md`, `docs/HANDOFF_V3.md`, `docs/OWNER_TASKS.md` (last two sections).
2. Run `git status` and `git fetch origin`. If the working tree has uncommitted or unpushed work, stop and show it to Roi. Another Claude Code session ("Rename project to Fellow") may be open on this folder: ask Roi to close it before you change files. Then update `main` from `origin/main`.
3. Save this prompt as `docs/specs/SPEC_C_whats_on.md` (commit it with Phase 0); append the Phase 1 prompt to it when it arrives, so later sessions build from the same text.
4. `docs/PIVOT.md` freezes pivot schema and features until the interviews are summarised. Roi lifted that freeze for this scope on 2026-12-14: he approved structure C, Phase 1 (week board and credits) on a preview branch with no merge to the live site until after the 5 conversations, and the 7 spec decisions as recommended. Do not ask again. Record this approval with the date in `docs/PIVOT.md` and `docs/DECISIONS.md` as part of Phase 0.

## Phase 0: Tel Aviv alive (task file `docs/tasks/TASK_24_tlv_alive.md`, branch `task/24-tlv-alive`)
Write the task file first, then do only this:
1. Silent fallbacks (AGENTS.md rule 2): find every place that swallows a Supabase error and renders an empty list. Make it fail loudly with a clear message. List each fix in the PR.
2. `scripts/sync_sheet_to_supabase.py`: teach it the contact-route columns from migration 0014 (sources: contact_email, email_type, contact_form_url, phone_public, other_links; curators where applicable). Add unit tests. Also check `TAB_GIDS` in that script: on 2026-12-14 its gids (events 1611726197, markets 332317369, sources 1809625646, opportunities 215945914, vocab 173468937) did not match the tabs of the v2 master sheet `Fellow_Master_Database_v2` (events 1413311443, markets 1327019297, sources 1476423131, opportunities 983936713), so it likely still reads the old v1 sheet. Read tabs by name, or update the gids from the v2 sheet, and make a missing tab fail loudly. Never read the `events_tlv_staging` tab.
3. The "Report a problem" link: read the address from an environment variable (`NEXT_PUBLIC_FEEDBACK_EMAIL`), throw if it is missing (rule 2), and add it to `.env.example` with a placeholder. Do not invent an address.
4. `/api/health`: report database reachability and the time of the last successful sync (read-only).
5. Update `docs/OWNER_TASKS.md` with "Phase 0 - only Roi": fill the 5 GitHub secrets for `data_sync.yml` (GOOGLE_SHEETS_ID = v2 sheet id from OWNER_TASKS, GOOGLE_SHEET_URL, GOOGLE_SERVICE_ACCOUNT_JSON, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY); set NEXT_PUBLIC_SHOW_DEMO=false and NEXT_PUBLIC_FEEDBACK_EMAIL in Vercel production; only after the 5 conversations and Roi's go-live decision: mark Tel Aviv `is_active = TRUE` in the master sheet `markets` tab, and move the reviewed rows from the `events_tlv_staging` tab into the `events` tab (the staging tab already holds this week's productions, checked on 2026-12-14).
Never print, write or commit a secret. Never run anything against the live database without asking Roi first.
Done when: `npm run build`, `npm run lint`, `python -m unittest discover -s scripts` pass; PR opened with their raw output. Do not merge to main.

Finish with commit + push of the branch and the PR. Reply to Roi in Hebrew with: what was done, what failed, and a short list split into "I can do this" and "Only you can do this", with the reason for each.

---

## Phase 1 prompt (received 2026-12-14, verbatim)

Roi approves now:
1. Merge PR #34 into main (CI green, 0015 already applied), then update local main from origin.
2. Then start Phase 1 from main, per the brief below. Append this brief to docs/specs/SPEC_C_whats_on.md first.

## Phase 1: This week + credits (task file `docs/tasks/TASK_25_this_week_credits.md`, branch `task/25-this-week-credits`)
Approved by Roi on 2026-12-14 (see step 0.4). Build on a preview branch only. Write the task file first, with an AGENTS.md rule 10 amendment that unblocks exactly this scope: productions, credits, credit confirmation links, repertoire, availability windows, the week board. Still blocked: in-app messaging, public follower counts, activity feed, algorithmic matching, digest/email. Rule 5 stays: the app never writes `events`, `sources`, `opportunities`, `markets`, `vocab`.

### Migrations (additive only, rule 6), numbered after the last file in `supabase/migrations/`
- `productions` (id uuid pk, title text not null, year int, premiere_date date, discipline text, event_id text references events(event_id) on delete set null, unique where not null, venue_source_id text references sources(source_id) on delete set null, venue_text text, festival_text text, city text, source_url text, description text check length <= 500, created_by uuid references profiles(id), created_at). RLS: public select; insert by authenticated with created_by = auth.uid(); update only by created_by.
- `credits` (id uuid pk, production_id uuid not null references productions on delete cascade, profile_id uuid references profiles on delete cascade, invited_name text, role text not null, role_detail text, status text not null check in ('self_declared','pending','confirmed_colleague','confirmed_org','declined'), source_url text, added_by uuid not null references profiles, confirmed_by uuid references profiles, confirmed_at timestamptz, is_public boolean not null default true, created_at). Unique (production_id, profile_id, role) where profile_id is not null. RLS: public select only when is_public, profile_id is not null and that profile is public; otherwise only auth.uid() in (profile_id, added_by). Insert by authenticated where added_by = auth.uid() and (profile_id = auth.uid() or the inserter already has a non-declined credit on the same production). Status changes only by the credited profile. Delete by the credited profile, or by added_by while status = 'pending'. 'confirmed_org' is reserved for Phase 3: no code path sets it now.
- `credit_invites` (token text pk, at least 128 bits of server-side randomness, credit_id uuid references credits on delete cascade, created_by uuid, expires_at timestamptz default now() + 30 days, used_at timestamptz). No public select. Redeem only through a SECURITY DEFINER function `redeem_credit_invite(token)`: requires a signed-in user, checks expiry and single use, attaches the credit to auth.uid() when profile_id is null, sets status 'confirmed_colleague' with confirmed_by = added_by. Document the exact semantics in the task file.
- `repertoire_items` (id, profile_id, production_id uuid null references productions on delete set null, title not null, author_text, role_text, status check in ('active','retired','touring_ready','desired'), duration_min int, cast_size int, tech_notes text, sort_order int). Owner-only write; at most 5 rows with status 'desired' per profile (trigger); public read when the profile is public.
- `availability_windows` (id, profile_id, city text not null, from_date date not null, until_date date not null check until_date >= from_date, note text). Owner-only write, max 3 per profile (trigger); public read when the profile is public.
- `profiles`: add `base_city text`, `field_visibility jsonb not null default '{}'`, `external_ids jsonb not null default '{}'`.
- `vocab`: add nullable `parent text`; insert category `credit_role`: dancer, choreographer, rehearsal_director, performer, creator, dramaturg, director, composer, sound_designer, musician, live_electronics, dj, lighting_designer, set_designer, costume_designer, video_artist, producer, each with a `parent` discipline value that exists in vocab (check 0004; leave null and say so where none fits).
- Views: `week_board` (events in active markets between two dates, left join productions on event_id, count of publicly visible credits), `worked_with` (profile_a, profile_b, production_count over non-declined credits of public profiles).

### UI (mobile-first ~390px, English UI, colours and fonts only from CSS variables, no yellow, no new dependencies)
- Navigation (`components/layout/nav-items.ts`): This week (/), People (/people), Me (/me). Remove Around and Discover from the nav; keep their routes and code.
- `/` This week: cards for Tel Aviv productions in the current week from `week_board` (title, dates, venue, disciplines, avatars of credited people, "I'm in this"). Discipline filter; previous/next week. Signed out: the same board with a one-line explanation and sign-up. Empty week: say so plainly, never fill it.
- "I'm in this": pick a role from `credit_role` filtered by the user's disciplines (with "show all"), optional role detail. Creates the production from the event if none exists, then a 'self_declared' credit. Two taps target.
- `/p/[id]` production page: title, dates, venue (link to the source page when venue_source_id is set), source link, credited people with role and badge (Self-declared, Confirmed, Sourced when source_url is set), "I'm in this", and for credited users "Add a colleague" (existing profile by handle, or a name only) plus "Copy confirmation link" per pending credit (`/c/[token]`). Names without a profile are shown only to their inviter and to themselves. The app sends no emails.
- `/p/new`: add a production that is not on the board (usually past work): title, year, venue from `sources` (name search) or free text, my role, colleagues to invite.
- `/c/[token]`: production, role, who added it; sign-in required; confirm or decline.
- `/me`: waiting for my answer, my productions, repertoire (suggestions derived from my credits, which I mark active / retired / touring-ready, plus up to 5 "desired"), availability windows, details and field visibility (split `components/profile/ProfileForm.tsx`; keep every existing field working), link to my public page.
- `/a/[handle]`: header (name, disciplines, base city, availability chip), Productions grouped by year, Repertoire, Media (existing gallery/showreel), Worked with, Contact (respect field_visibility). Update the OG image if it lists fields.
- `/policy`: short page, plain English: Fellow does not train AI on your content; you can export and delete everything. Export itself comes in Phase 2; say so on the page.
- Zod schemas for every form in `lib/schemas/`.

### Verification (paste raw output in the PR)
- `npm run build`, `npm run lint`, `python -m unittest discover -s scripts` (build from a copy outside the repo if the worktree build hangs again).
- An RLS test script under `scripts/` or `supabase/tests/` that, against a local or branch database, proves: B cannot edit A's repertoire/availability; B cannot add a credit on a production where B has no credit; a name-only credit is not visible to a third user; an invite token works once and expires; the app role cannot insert into `events`.
- Do not apply migrations to the live project and do not merge to `main`. Deploy a Vercel preview from the branch, give Roi its URL, tell him exactly which command applies the migrations to a branch or the live database (and where to run it), and wait for his yes.

Finish every session with commit + push of the branch and a PR per task. Reply to Roi in Hebrew with: what was done, what failed, and a short list split into "I can do this" and "Only you can do this", with the reason for each.
