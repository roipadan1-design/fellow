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
