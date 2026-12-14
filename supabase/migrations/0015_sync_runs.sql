-- 0015_sync_runs.sql
-- One row per successful Sheet -> database sync, so /api/health can report when the
-- data was last refreshed. Written only by scripts/sync_sheet_to_supabase.py
-- (service role); public read, no app write policy (rule 5). Additive only (rule 6).

CREATE TABLE IF NOT EXISTS public.sync_runs (
  run_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  finished_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
  row_counts JSONB NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE public.sync_runs ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "Public read sync_runs" ON public.sync_runs FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
