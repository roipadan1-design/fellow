-- 0017_repertoire_availability.sql: Task 25. A profile's repertoire and the windows when
-- the person is available in a city. Additive only (AGENTS.md rule 6).

CREATE TABLE IF NOT EXISTS public.repertoire_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  production_id UUID REFERENCES public.productions(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  author_text TEXT CHECK (author_text IS NULL OR char_length(author_text) <= 200),
  role_text TEXT CHECK (role_text IS NULL OR char_length(role_text) <= 200),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'retired', 'touring_ready', 'desired')),
  duration_min INT CHECK (duration_min IS NULL OR duration_min BETWEEN 1 AND 1000),
  cast_size INT CHECK (cast_size IS NULL OR cast_size BETWEEN 1 AND 500),
  tech_notes TEXT CHECK (tech_notes IS NULL OR char_length(tech_notes) <= 1000),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_repertoire_profile ON public.repertoire_items (profile_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_repertoire_production
  ON public.repertoire_items (profile_id, production_id) WHERE production_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.availability_windows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  city TEXT NOT NULL CHECK (char_length(btrim(city)) BETWEEN 1 AND 120),
  from_date DATE NOT NULL,
  until_date DATE NOT NULL,
  note TEXT CHECK (note IS NULL OR char_length(note) <= 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_window_order CHECK (until_date >= from_date)
);

CREATE INDEX IF NOT EXISTS idx_availability_profile ON public.availability_windows (profile_id);

-- Limits. The advisory lock stops two parallel inserts from both passing the count.
CREATE OR REPLACE FUNCTION public.limit_desired_repertoire()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'desired' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('repertoire:' || NEW.profile_id::text, 0));
    IF (SELECT count(*) FROM public.repertoire_items
        WHERE profile_id = NEW.profile_id AND status = 'desired' AND id <> NEW.id) >= 5 THEN
      RAISE EXCEPTION 'You can list at most 5 desired works' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_repertoire_desired_limit
  BEFORE INSERT OR UPDATE ON public.repertoire_items
  FOR EACH ROW EXECUTE FUNCTION public.limit_desired_repertoire();

CREATE OR REPLACE FUNCTION public.limit_availability_windows()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('availability:' || NEW.profile_id::text, 0));
  IF (SELECT count(*) FROM public.availability_windows
      WHERE profile_id = NEW.profile_id AND id <> NEW.id) >= 3 THEN
    RAISE EXCEPTION 'You can list at most 3 availability windows' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_availability_limit
  BEFORE INSERT OR UPDATE ON public.availability_windows
  FOR EACH ROW EXECUTE FUNCTION public.limit_availability_windows();

ALTER TABLE public.repertoire_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_windows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Read repertoire of public profiles" ON public.repertoire_items FOR SELECT
  USING (
    auth.uid() = profile_id
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.is_public)
  );
CREATE POLICY "Owner inserts repertoire" ON public.repertoire_items FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = profile_id);
CREATE POLICY "Owner updates repertoire" ON public.repertoire_items FOR UPDATE TO authenticated
  USING (auth.uid() = profile_id) WITH CHECK (auth.uid() = profile_id);
CREATE POLICY "Owner deletes repertoire" ON public.repertoire_items FOR DELETE TO authenticated
  USING (auth.uid() = profile_id);

CREATE POLICY "Read availability of public profiles" ON public.availability_windows FOR SELECT
  USING (
    auth.uid() = profile_id
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.is_public)
  );
CREATE POLICY "Owner inserts availability" ON public.availability_windows FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = profile_id);
CREATE POLICY "Owner updates availability" ON public.availability_windows FOR UPDATE TO authenticated
  USING (auth.uid() = profile_id) WITH CHECK (auth.uid() = profile_id);
CREATE POLICY "Owner deletes availability" ON public.availability_windows FOR DELETE TO authenticated
  USING (auth.uid() = profile_id);
