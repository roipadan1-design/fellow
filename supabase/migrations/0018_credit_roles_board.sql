-- 0018_credit_roles_board.sql: Task 25. New profile columns, the credit_role vocabulary,
-- and the two read views. Additive only (AGENTS.md rule 6). Owner-run like every
-- migration: the app itself never writes vocab.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS base_city TEXT
  CHECK (base_city IS NULL OR char_length(base_city) <= 120);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS field_visibility JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS external_ids JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.vocab ADD COLUMN IF NOT EXISTS parent TEXT;

-- parent = the discipline value the role belongs to. NULL where no discipline fits.
INSERT INTO public.vocab (category, value, label, sort_order, parent) VALUES
  ('credit_role', 'dancer',             'Dancer',              1, 'dance'),
  ('credit_role', 'choreographer',      'Choreographer',       2, 'dance'),
  ('credit_role', 'rehearsal_director', 'Rehearsal director',  3, 'dance'),
  ('credit_role', 'performer',          'Performer',           4, 'performance'),
  ('credit_role', 'creator',            'Creator',             5, 'performance'),
  ('credit_role', 'dramaturg',          'Dramaturg',           6, 'theatre'),
  ('credit_role', 'director',           'Director',            7, 'theatre'),
  ('credit_role', 'composer',           'Composer',            8, 'music'),
  ('credit_role', 'sound_designer',     'Sound designer',      9, 'sound'),
  ('credit_role', 'musician',           'Musician',           10, 'music'),
  ('credit_role', 'live_electronics',   'Live electronics',   11, 'sound'),
  ('credit_role', 'dj',                 'DJ',                 12, 'music'),
  ('credit_role', 'lighting_designer',  'Lighting designer',  13, NULL),
  ('credit_role', 'set_designer',       'Set designer',       14, NULL),
  ('credit_role', 'costume_designer',   'Costume designer',   15, NULL),
  ('credit_role', 'video_artist',       'Video artist',       16, 'visual_art'),
  ('credit_role', 'producer',           'Producer',           17, NULL)
ON CONFLICT (category, value) DO NOTHING;

-- Events in active markets with their production and how many credits anyone can see.
-- security_invoker keeps the underlying RLS; the credit conditions are spelled out so a
-- signed-in user's private rows never change the public number.
CREATE OR REPLACE VIEW public.week_board WITH (security_invoker = true) AS
  SELECT
    e.event_id,
    e.market,
    m.display_name AS market_name,
    m.timezone,
    e.title,
    e.venue_name,
    e.source_id AS venue_source_id,
    e.event_type,
    e.disciplines,
    e.date,
    e.time,
    e.end_date,
    e.ticket_url,
    e.evidence_url,
    e.is_demo,
    pr.id AS production_id,
    (
      SELECT count(DISTINCT c.profile_id)
      FROM public.credits c
      JOIN public.profiles p ON p.id = c.profile_id AND p.is_public
      WHERE c.production_id = pr.id
        AND c.is_public
        AND c.status IN ('self_declared', 'confirmed_colleague', 'confirmed_org')
    )::INT AS credit_count
  FROM public.events e
  JOIN public.markets m ON m.slug = e.market AND m.is_active
  LEFT JOIN public.productions pr ON pr.event_id = e.event_id;

-- Pairs of public profiles with a published credit on the same production, both directions.
CREATE OR REPLACE VIEW public.worked_with WITH (security_invoker = true) AS
  WITH shown AS (
    SELECT DISTINCT c.production_id, c.profile_id
    FROM public.credits c
    JOIN public.profiles p ON p.id = c.profile_id AND p.is_public
    WHERE c.is_public AND c.status IN ('self_declared', 'confirmed_colleague', 'confirmed_org')
  )
  SELECT a.profile_id AS profile_a, b.profile_id AS profile_b, count(*)::INT AS production_count
  FROM shown a
  JOIN shown b ON b.production_id = a.production_id AND b.profile_id <> a.profile_id
  GROUP BY a.profile_id, b.profile_id;

GRANT SELECT ON public.week_board, public.worked_with TO anon, authenticated;
