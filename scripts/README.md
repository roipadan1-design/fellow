# Google Sheet → Supabase Sync Pipeline

This script (`scripts/sync_sheet_to_supabase.py`) reads curated data from Google Sheets and mirrors it into Supabase Postgres.

## Setup & Environment
Requires the following secrets:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GOOGLE_SHEETS_ID`
- `GOOGLE_SERVICE_ACCOUNT_JSON`

## Local Testing
To test validation without network calls:
```bash
python3 -m unittest scripts/test_sync_validation.py
```

## Tabs

Read by name (service account) or by gid (public CSV): `markets`, `sources`, `opportunities`,
`events`, `curators`. A tab that cannot be read, or fails validation, stops the run before
anything is written. `vocab` is migration-seeded and `events_tlv_staging` is never read.
Each successful live run adds a row to `sync_runs` (migration 0015), which `/api/health` reports.
