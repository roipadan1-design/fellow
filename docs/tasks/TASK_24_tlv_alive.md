# Task 24 — Tel Aviv alive (Phase 0 of SPEC C)

Branch: `task/24-tlv-alive`. Spec: `docs/specs/SPEC_C_whats_on.md`. **Do not merge to `main`.**

## Scope (nothing else)

1. **Silent fallbacks (AGENTS.md rule 2).** Every Supabase error that is swallowed and rendered
   as an empty list (or as "not found" / "not saved") must fail loudly with a clear message.
2. **Sync script.** Contact-route columns from migration 0014, with unit tests. Tab reading must
   match `Fellow_Master_Database_v2`; a missing tab fails the run. Never read `events_tlv_staging`.
3. **"Report a problem".** Address from `NEXT_PUBLIC_FEEDBACK_EMAIL`, throw when missing,
   placeholder in `.env.example`.
4. **`/api/health`.** Database reachability and time of the last successful sync. Read-only.
5. **`docs/OWNER_TASKS.md`.** Section "Phase 0 - only Roi".

Plus: record the 2026-12-14 approval in `docs/PIVOT.md` and `docs/DECISIONS.md`.

## Out of scope

Week board, credits, new tabs, any Phase 1 or Phase 2 work. No writes to the live database.
No edits to the master sheet.

## Verification

```
npm run build
npm run lint
python -m unittest discover -s scripts
```
