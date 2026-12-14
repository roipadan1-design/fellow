-- 0016_productions_credits.sql: Task 25 (SPEC C, Phase 1). Productions, credits and
-- credit confirmation links. Additive only (AGENTS.md rule 6). The curated tables
-- (markets, vocab, sources, opportunities, events) are read here, never written.

-- 1. PRODUCTIONS

CREATE TABLE IF NOT EXISTS public.productions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  year INT CHECK (year IS NULL OR year BETWEEN 1900 AND 2100),
  premiere_date DATE,
  discipline TEXT,
  event_id TEXT REFERENCES public.events(event_id) ON DELETE SET NULL,
  venue_source_id TEXT REFERENCES public.sources(source_id) ON DELETE SET NULL,
  venue_text TEXT CHECK (venue_text IS NULL OR char_length(venue_text) <= 200),
  festival_text TEXT CHECK (festival_text IS NULL OR char_length(festival_text) <= 200),
  city TEXT,
  source_url TEXT CHECK (source_url IS NULL OR source_url ~* '^https?://'),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 500),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_productions_event
  ON public.productions (event_id) WHERE event_id IS NOT NULL;

ALTER TABLE public.productions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read productions" ON public.productions FOR SELECT USING (true);

-- A production tied to an event is only created by production_for_event(), which copies
-- the curated row, so nobody can attach their own title to a curated event.
CREATE POLICY "Insert own production" ON public.productions FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND event_id IS NULL);

CREATE POLICY "Update own production" ON public.productions FOR UPDATE TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());

-- The event link and the owner never change from the app.
REVOKE UPDATE ON public.productions FROM anon, authenticated;
GRANT UPDATE (title, year, premiere_date, discipline, venue_source_id, venue_text,
              festival_text, city, source_url, description)
  ON public.productions TO authenticated;

-- 2. CREDITS

CREATE TABLE IF NOT EXISTS public.credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  production_id UUID NOT NULL REFERENCES public.productions(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_name TEXT CHECK (invited_name IS NULL OR char_length(btrim(invited_name)) BETWEEN 1 AND 120),
  role TEXT NOT NULL,
  role_detail TEXT CHECK (role_detail IS NULL OR char_length(role_detail) <= 120),
  status TEXT NOT NULL CHECK (status IN
    ('self_declared', 'pending', 'confirmed_colleague', 'confirmed_org', 'declined')),
  source_url TEXT CHECK (source_url IS NULL OR source_url ~* '^https?://'),
  added_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  confirmed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  is_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_credit_who CHECK (profile_id IS NOT NULL OR invited_name IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_credits_person_role
  ON public.credits (production_id, profile_id, role) WHERE profile_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_credits_production ON public.credits (production_id);
CREATE INDEX IF NOT EXISTS idx_credits_profile ON public.credits (profile_id);

-- Does the signed-in user hold a credit (not declined) on this production?
-- SECURITY DEFINER because a policy on credits cannot itself query credits.
CREATE OR REPLACE FUNCTION public.has_production_credit(p_production UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.credits
    WHERE production_id = p_production AND profile_id = auth.uid() AND status <> 'declined'
  );
$$;
REVOKE EXECUTE ON FUNCTION public.has_production_credit(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_production_credit(UUID) TO authenticated;

ALTER TABLE public.credits ENABLE ROW LEVEL SECURITY;

-- A pending or declined claim is never published: it is visible to the two people in it.
CREATE POLICY "Read public or own credits" ON public.credits FOR SELECT
  USING (
    auth.uid() = profile_id
    OR auth.uid() = added_by
    OR (
      is_public
      AND status IN ('self_declared', 'confirmed_colleague', 'confirmed_org')
      AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.is_public)
    )
  );

CREATE POLICY "Insert credit" ON public.credits FOR INSERT TO authenticated
  WITH CHECK (
    added_by = auth.uid()
    AND (
      (profile_id = auth.uid() AND status = 'self_declared' AND invited_name IS NULL)
      OR (
        profile_id IS DISTINCT FROM auth.uid()
        AND status = 'pending'
        AND public.has_production_credit(production_id)
        AND (
          profile_id IS NULL
          OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.is_public)
        )
      )
    )
  );

CREATE POLICY "Credited person updates" ON public.credits FOR UPDATE TO authenticated
  USING (auth.uid() = profile_id) WITH CHECK (auth.uid() = profile_id);

CREATE POLICY "Delete own credit or own pending claim" ON public.credits FOR DELETE TO authenticated
  USING (auth.uid() = profile_id OR (auth.uid() = added_by AND status = 'pending'));

-- source_url and the confirmation columns are never writable from the app.
REVOKE INSERT, UPDATE ON public.credits FROM anon, authenticated;
GRANT INSERT (production_id, profile_id, invited_name, role, role_detail, status, added_by)
  ON public.credits TO authenticated;
GRANT UPDATE (status, role_detail, is_public) ON public.credits TO authenticated;

CREATE OR REPLACE FUNCTION public.check_credit_write()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT EXISTS (SELECT 1 FROM public.vocab WHERE category = 'credit_role' AND value = NEW.role) THEN
      RAISE EXCEPTION 'Unknown credit role: %', NEW.role USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  -- Status transitions made directly by the app. The SECURITY DEFINER functions below
  -- run as their owner and do their own checks.
  IF NEW.status IS DISTINCT FROM OLD.status AND current_user IN ('anon', 'authenticated') THEN
    IF NEW.status = 'declined' THEN
      NEW.confirmed_by := NULL;
      NEW.confirmed_at := NULL;
    ELSIF NEW.status = 'confirmed_colleague' AND NEW.added_by <> NEW.profile_id THEN
      NEW.confirmed_by := NEW.added_by;
      NEW.confirmed_at := now();
    ELSIF NEW.status = 'self_declared' AND NEW.added_by = NEW.profile_id THEN
      NEW.confirmed_by := NULL;
      NEW.confirmed_at := NULL;
    ELSE
      RAISE EXCEPTION 'A credit cannot change from % to %', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_credits_check
  BEFORE INSERT OR UPDATE ON public.credits
  FOR EACH ROW EXECUTE FUNCTION public.check_credit_write();

-- When someone deletes their account, credits they added for colleagues stay with the
-- colleague instead of disappearing with the inviter.
CREATE OR REPLACE FUNCTION public.keep_colleague_credits()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.credits
  SET added_by = profile_id
  WHERE added_by = OLD.id AND profile_id IS NOT NULL AND profile_id <> OLD.id;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_profiles_keep_colleague_credits
  BEFORE DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.keep_colleague_credits();

-- 3. PRODUCTION FROM AN EVENT

-- Copies the curated event row. created_by stays NULL so no user can edit curated facts.
-- premiere_date stays NULL: an event date is not proof of a premiere.
CREATE OR REPLACE FUNCTION public.production_for_event(p_event_id TEXT)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in first' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.productions
    (title, year, discipline, event_id, venue_source_id, venue_text, city, source_url, description)
  SELECT
    left(e.title, 200),
    EXTRACT(YEAR FROM e.date)::INT,
    e.disciplines[1],
    e.event_id,
    (SELECT s.source_id FROM public.sources s WHERE s.source_id = e.source_id),
    left(e.venue_name, 200),
    e.market,
    CASE WHEN e.evidence_url ~* '^https?://' THEN e.evidence_url END,
    left(e.description, 500)
  FROM public.events e
  JOIN public.markets m ON m.slug = e.market AND m.is_active
  WHERE e.event_id = p_event_id
  ON CONFLICT (event_id) WHERE event_id IS NOT NULL DO NOTHING;

  SELECT id INTO v_id FROM public.productions WHERE event_id = p_event_id;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'No such event on the board' USING ERRCODE = 'P0002';
  END IF;
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.production_for_event(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.production_for_event(TEXT) TO authenticated;

-- 4. CONFIRMATION LINKS

CREATE TABLE IF NOT EXISTS public.credit_invites (
  token TEXT PRIMARY KEY
    DEFAULT (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  credit_id UUID NOT NULL REFERENCES public.credits(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '30 days'),
  used_at TIMESTAMPTZ
);

-- No policies at all: tokens are reachable only through the functions below.
ALTER TABLE public.credit_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.credit_invites FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_credit_invite(p_credit UUID)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_token TEXT;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.credits
    WHERE id = p_credit AND added_by = auth.uid() AND status = 'pending'
    FOR UPDATE
  ) THEN
    RAISE EXCEPTION 'Only the person who added a pending credit can make its link' USING ERRCODE = '42501';
  END IF;

  SELECT token INTO v_token FROM public.credit_invites
  WHERE credit_id = p_credit AND used_at IS NULL AND expires_at > now()
  ORDER BY expires_at DESC LIMIT 1;

  IF v_token IS NULL THEN
    INSERT INTO public.credit_invites (credit_id, created_by)
    VALUES (p_credit, auth.uid()) RETURNING token INTO v_token;
  END IF;
  RETURN v_token;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_credit_invite(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_credit_invite(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_credit_invite(p_token TEXT)
RETURNS TABLE (
  state TEXT,
  production_id UUID,
  production_title TEXT,
  production_year INT,
  role TEXT,
  role_detail TEXT,
  invited_name TEXT,
  inviter_name TEXT,
  inviter_handle TEXT
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    CASE
      WHEN i.used_at IS NOT NULL OR c.status <> 'pending' THEN 'used'
      WHEN i.expires_at <= now() THEN 'expired'
      WHEN c.added_by = auth.uid() THEN 'yours'
      ELSE 'open'
    END,
    pr.id, pr.title, pr.year, c.role, c.role_detail, c.invited_name,
    a.full_name,
    CASE WHEN a.is_public THEN a.handle END
  FROM public.credit_invites i
  JOIN public.credits c ON c.id = i.credit_id
  JOIN public.productions pr ON pr.id = c.production_id
  JOIN public.profiles a ON a.id = c.added_by
  WHERE i.token = p_token AND auth.uid() IS NOT NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.get_credit_invite(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_credit_invite(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.redeem_credit_invite(p_token TEXT, p_accept BOOLEAN DEFAULT true)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_invite public.credit_invites%ROWTYPE;
  v_credit public.credits%ROWTYPE;
  v_existing UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in first' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_invite FROM public.credit_invites WHERE token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This link is not valid' USING ERRCODE = 'P0002';
  END IF;
  IF v_invite.used_at IS NOT NULL THEN
    RAISE EXCEPTION 'This link was already used' USING ERRCODE = 'P0001';
  END IF;
  IF v_invite.expires_at <= now() THEN
    RAISE EXCEPTION 'This link has expired' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_credit FROM public.credits WHERE id = v_invite.credit_id FOR UPDATE;
  IF v_credit.added_by = v_uid THEN
    RAISE EXCEPTION 'You cannot answer your own link' USING ERRCODE = '42501';
  END IF;
  IF v_credit.status <> 'pending' THEN
    RAISE EXCEPTION 'This credit was already answered' USING ERRCODE = 'P0001';
  END IF;
  IF v_credit.profile_id IS NOT NULL AND v_credit.profile_id <> v_uid THEN
    RAISE EXCEPTION 'This link is for someone else' USING ERRCODE = '42501';
  END IF;

  IF NOT p_accept THEN
    UPDATE public.credits SET status = 'declined' WHERE id = v_credit.id;
  ELSE
    IF v_credit.profile_id IS NULL THEN
      SELECT id INTO v_existing FROM public.credits
      WHERE production_id = v_credit.production_id AND profile_id = v_uid AND role = v_credit.role;
    END IF;

    IF v_existing IS NOT NULL THEN
      UPDATE public.credits
      SET status = 'confirmed_colleague', added_by = v_credit.added_by,
          confirmed_by = v_credit.added_by, confirmed_at = now()
      WHERE id = v_existing;
      UPDATE public.credits SET status = 'declined' WHERE id = v_credit.id;
    ELSE
      UPDATE public.credits
      SET profile_id = v_uid, status = 'confirmed_colleague',
          confirmed_by = v_credit.added_by, confirmed_at = now()
      WHERE id = v_credit.id;
    END IF;
  END IF;

  UPDATE public.credit_invites SET used_at = now() WHERE token = p_token;
  RETURN v_credit.production_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.redeem_credit_invite(TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_credit_invite(TEXT, BOOLEAN) TO authenticated;
