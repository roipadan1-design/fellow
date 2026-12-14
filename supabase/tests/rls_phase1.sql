-- RLS tests for Task 25. Run by scripts/run_rls_tests.py against a throwaway database.
\set ON_ERROR_STOP on

CREATE SCHEMA test;
GRANT USAGE ON SCHEMA test TO anon, authenticated;

-- The statement must touch exactly `expected` rows (RLS hides rows silently).
CREATE FUNCTION test.rows(label TEXT, stmt TEXT, expected INT) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE n INT;
BEGIN
  EXECUTE stmt;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> expected THEN RAISE EXCEPTION 'FAIL - %: % rows, expected %', label, n, expected; END IF;
  RAISE NOTICE 'ok - %', label;
END $$;

-- The statement must be refused.
CREATE FUNCTION test.refuses(label TEXT, stmt TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'ok - % (%)', label, SQLERRM;
    RETURN;
  END;
  RAISE EXCEPTION 'FAIL - %: the statement was allowed', label;
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA test TO anon, authenticated;

-- Fixtures (as the database owner): three public people and one private one.
\set a '''aaaaaaaa-0000-0000-0000-000000000001'''
\set b '''bbbbbbbb-0000-0000-0000-000000000002'''
\set c '''cccccccc-0000-0000-0000-000000000003'''
\set d '''dddddddd-0000-0000-0000-000000000004'''
INSERT INTO auth.users (id, email) VALUES
  (:a, 'a@example.test'), (:b, 'b@example.test'), (:c, 'c@example.test'), (:d, 'd@example.test');
UPDATE public.profiles SET is_public = true WHERE id IN (:a, :b, :c);
UPDATE public.markets SET is_active = true WHERE slug = 'tel_aviv';
INSERT INTO public.events (event_id, market, venue_name, title, event_type, disciplines, date)
  VALUES ('test-event', 'tel_aviv', 'Test venue', 'Test event', 'performance', ARRAY['dance'], CURRENT_DATE);

-- ---------- A ----------
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', :a, false);

SELECT test.rows('A creates the production from the event',
  $$SELECT public.production_for_event('test-event')$$, 1);
SELECT id AS prod FROM public.productions WHERE event_id = 'test-event' \gset
SELECT set_config('test.prod', :'prod', false);
SELECT test.rows('a second call reuses it',
  $$SELECT 1 WHERE public.production_for_event('test-event') = current_setting('test.prod')::uuid$$, 1);
SELECT test.refuses('no direct insert of a production tied to an event',
  $$INSERT INTO public.productions (title, event_id, created_by) VALUES ('x', 'test-event', auth.uid())$$);
SELECT test.rows('nobody edits an event-derived production',
  $$UPDATE public.productions SET title = 'changed' WHERE id = current_setting('test.prod')::uuid$$, 0);
SELECT test.refuses('a javascript: source link is refused',
  $$INSERT INTO public.productions (title, source_url, created_by) VALUES ('x', 'javascript:alert(1)', auth.uid())$$);

SELECT test.rows('A adds a self-declared credit', format(
  $$INSERT INTO public.credits (production_id, profile_id, role, status, added_by)
    VALUES (%L, auth.uid(), 'choreographer', 'self_declared', auth.uid())$$, :'prod'), 1);
SELECT test.refuses('confirmed_org cannot be set', format(
  $$INSERT INTO public.credits (production_id, profile_id, role, status, added_by)
    VALUES (%L, auth.uid(), 'dancer', 'confirmed_org', auth.uid())$$, :'prod'));
SELECT test.refuses('source_url cannot be set from the app', format(
  $$INSERT INTO public.credits (production_id, profile_id, role, status, added_by, source_url)
    VALUES (%L, auth.uid(), 'dancer', 'self_declared', auth.uid(), 'https://example.test')$$, :'prod'));
SELECT test.refuses('unknown role is refused', format(
  $$INSERT INTO public.credits (production_id, profile_id, role, status, added_by)
    VALUES (%L, auth.uid(), 'astronaut', 'self_declared', auth.uid())$$, :'prod'));

INSERT INTO public.repertoire_items (profile_id, title) VALUES (auth.uid(), 'A work');
INSERT INTO public.availability_windows (profile_id, city, from_date, until_date)
  VALUES (auth.uid(), 'Somewhere', CURRENT_DATE, CURRENT_DATE);

SELECT test.refuses('app role cannot insert into events',
  $$INSERT INTO public.events (event_id, market, venue_name, title, event_type, date)
    VALUES ('x', 'tel_aviv', 'v', 't', 'performance', CURRENT_DATE)$$);
SELECT test.rows('app role cannot change events', $$UPDATE public.events SET title = 'x'$$, 0);
SELECT test.refuses('app role cannot insert into vocab',
  $$INSERT INTO public.vocab (category, value, label) VALUES ('credit_role', 'x', 'x')$$);

-- ---------- B, who has no credit yet ----------
SELECT set_config('request.jwt.claim.sub', :b, false);

SELECT test.rows('B cannot edit A repertoire', $$UPDATE public.repertoire_items SET title = 'mine'$$, 0);
SELECT test.rows('B cannot delete A repertoire', $$DELETE FROM public.repertoire_items$$, 0);
SELECT test.rows('B cannot edit A availability', $$UPDATE public.availability_windows SET city = 'mine'$$, 0);
SELECT test.rows('B cannot delete A availability', $$DELETE FROM public.availability_windows$$, 0);
SELECT test.refuses('B cannot insert repertoire for A', format(
  $$INSERT INTO public.repertoire_items (profile_id, title) VALUES (%L, 'x')$$, :a));
SELECT test.refuses('B without a credit cannot add a name', format(
  $$INSERT INTO public.credits (production_id, invited_name, role, status, added_by)
    VALUES (%L, 'Someone', 'dancer', 'pending', auth.uid())$$, :'prod'));
SELECT test.refuses('B without a credit cannot add another person', format(
  $$INSERT INTO public.credits (production_id, profile_id, role, status, added_by)
    VALUES (%L, %L, 'dancer', 'pending', auth.uid())$$, :'prod', :c));
SELECT test.rows('B cannot change A credit', $$UPDATE public.credits SET status = 'declined'$$, 0);
SELECT test.rows('B cannot delete A credit', $$DELETE FROM public.credits$$, 0);

-- ---------- A adds colleagues ----------
SELECT set_config('request.jwt.claim.sub', :a, false);
INSERT INTO public.credits (production_id, invited_name, role, status, added_by)
  VALUES (:'prod', 'Name Only', 'dancer', 'pending', auth.uid());
INSERT INTO public.credits (production_id, invited_name, role, status, added_by)
  VALUES (:'prod', 'Second Name', 'performer', 'pending', auth.uid());
INSERT INTO public.credits (production_id, profile_id, role, status, added_by)
  VALUES (:'prod', :c, 'composer', 'pending', auth.uid());
SELECT test.refuses('A cannot confirm on someone else behalf',
  $$UPDATE public.credits SET confirmed_by = auth.uid()$$);
SELECT id AS named FROM public.credits WHERE invited_name = 'Name Only' \gset
SELECT id AS named2 FROM public.credits WHERE invited_name = 'Second Name' \gset
SELECT public.create_credit_invite(:'named') AS tok \gset
SELECT public.create_credit_invite(:'named2') AS tok2 \gset
SELECT test.rows('the same open link is returned again',
  format($$SELECT 1 WHERE public.create_credit_invite(%L) = %L$$, :'named', :'tok'), 1);
SELECT test.rows('token is at least 128 bits',
  format($$SELECT 1 WHERE length(%L) >= 32$$, :'tok'), 1);
SELECT test.refuses('A cannot read the invite table', $$SELECT * FROM public.credit_invites$$);
SELECT test.refuses('A cannot redeem their own link',
  format($$SELECT public.redeem_credit_invite(%L)$$, :'tok'));

-- ---------- third user and anon ----------
SELECT set_config('request.jwt.claim.sub', :b, false);
SELECT test.rows('a name-only credit is hidden from a third user',
  $$SELECT * FROM public.credits WHERE profile_id IS NULL$$, 0);
SELECT test.rows('a pending credit is hidden from a third user',
  $$SELECT * FROM public.credits WHERE status = 'pending'$$, 0);
SELECT test.refuses('B cannot make a link for A claim',
  format($$SELECT public.create_credit_invite(%L)$$, :'named'));

RESET ROLE;
SET ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', false);
SELECT test.rows('anon sees only the published credit', $$SELECT * FROM public.credits$$, 1);
SELECT test.rows('board counts one credited person',
  $$SELECT * FROM public.week_board WHERE event_id = 'test-event' AND credit_count = 1$$, 1);
SELECT test.refuses('anon cannot redeem', format($$SELECT public.redeem_credit_invite(%L)$$, :'tok'));
SELECT test.refuses('anon cannot read an invite', format($$SELECT * FROM public.get_credit_invite(%L)$$, :'tok'));
SELECT test.refuses('anon cannot insert into events',
  $$INSERT INTO public.events (event_id, market, venue_name, title, event_type, date)
    VALUES ('x', 'tel_aviv', 'v', 't', 'performance', CURRENT_DATE)$$);

-- ---------- invite works once and expires ----------
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', :b, false);
SELECT test.rows('B redeems the link',
  format($$SELECT public.redeem_credit_invite(%L)$$, :'tok'), 1);
SELECT test.rows('the credit is now B and confirmed',
  $$SELECT * FROM public.credits WHERE profile_id = auth.uid() AND status = 'confirmed_colleague'
      AND confirmed_by = added_by AND confirmed_at IS NOT NULL$$, 1);
SELECT test.refuses('the link works once',
  format($$SELECT public.redeem_credit_invite(%L)$$, :'tok'));
SELECT set_config('request.jwt.claim.sub', :c, false);
SELECT test.refuses('and not for anyone else',
  format($$SELECT public.redeem_credit_invite(%L)$$, :'tok'));
SELECT test.rows('C confirms the credit made for them', $$UPDATE public.credits
  SET status = 'confirmed_colleague' WHERE profile_id = auth.uid()$$, 1);
SELECT test.refuses('C cannot mark it self-declared', $$UPDATE public.credits
  SET status = 'self_declared' WHERE profile_id = auth.uid()$$);
SELECT test.refuses('C cannot set confirmed_org', $$UPDATE public.credits
  SET status = 'confirmed_org' WHERE profile_id = auth.uid()$$);

RESET ROLE;
UPDATE public.credit_invites SET expires_at = now() - interval '1 minute' WHERE token = :'tok2';
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', :d, false);
SELECT test.rows('an old link reads as expired',
  format($$SELECT * FROM public.get_credit_invite(%L) WHERE state = 'expired'$$, :'tok2'), 1);
SELECT test.refuses('an expired link cannot be redeemed',
  format($$SELECT public.redeem_credit_invite(%L)$$, :'tok2'));

SELECT test.rows('three people worked together',
  format($$SELECT * FROM public.worked_with WHERE profile_a = %L$$, :a), 2);

-- ---------- limits ----------
SELECT set_config('request.jwt.claim.sub', :a, false);
INSERT INTO public.repertoire_items (profile_id, title, status)
  SELECT auth.uid(), 'Desired ' || g, 'desired' FROM generate_series(1, 5) g;
SELECT test.refuses('no sixth desired work',
  $$INSERT INTO public.repertoire_items (profile_id, title, status) VALUES (auth.uid(), 'x', 'desired')$$);
INSERT INTO public.availability_windows (profile_id, city, from_date, until_date)
  SELECT auth.uid(), 'City ' || g, CURRENT_DATE, CURRENT_DATE FROM generate_series(1, 2) g;
SELECT test.refuses('no fourth availability window',
  $$INSERT INTO public.availability_windows (profile_id, city, from_date, until_date)
    VALUES (auth.uid(), 'x', CURRENT_DATE, CURRENT_DATE)$$);
SELECT test.refuses('a window cannot end before it starts',
  $$UPDATE public.availability_windows SET until_date = from_date - 1$$);

-- ---------- account deletion ----------
RESET ROLE;
DELETE FROM auth.users WHERE id = :a;
SELECT test.rows('colleague credits survive the inviter',
  $$SELECT * FROM public.credits WHERE status = 'confirmed_colleague'$$, 2);

\echo 'ALL RLS TESTS PASSED'
