-- 0019_revoke_keep_colleague_credits.sql: Task 25 hardening. keep_colleague_credits() is a
-- trigger function (0016). It must not be callable through the REST API by anon or
-- signed-in users. Triggers keep firing: EXECUTE is not checked when a trigger runs.
-- A REVOKE only, no data or structure change (AGENTS.md rule 6).

REVOKE EXECUTE ON FUNCTION public.keep_colleague_credits() FROM PUBLIC, anon, authenticated;
