# Task 25: This week + credits (Phase 1 of SPEC C)

Branch: `task/25-this-week-credits`. Preview only: no merge to `main`, no migration on the live
database, until Roi says yes. Full brief: `docs/specs/SPEC_C_whats_on.md`, "Phase 1 prompt".
Approved by Roi on 2026-12-14.

## Scope

Unblocked (and nothing else): productions, credits, credit confirmation links, repertoire,
availability windows, the week board. Still blocked: in-app messaging, public follower counts,
activity feed, algorithmic matching, digest/email. The app never writes `events`, `sources`,
`opportunities`, `markets`, `vocab`.

## Database (additive only)

- `0016_productions_credits.sql`: `productions`, `credits`, `credit_invites`, their RLS and the
  functions `production_for_event`, `create_credit_invite`, `get_credit_invite`,
  `redeem_credit_invite`.
- `0017_repertoire_availability.sql`: `repertoire_items`, `availability_windows`.
- `0018_credit_roles_board.sql`: `profiles.base_city / field_visibility / external_ids`,
  `vocab.parent`, the `credit_role` category, the views `week_board` and `worked_with`.

## Credit states

| Status | How it is reached | Public |
|---|---|---|
| `self_declared` | I add my own credit | yes |
| `pending` | a credited colleague adds me, or a name | no |
| `confirmed_colleague` | the credited person confirms | yes |
| `declined` | the credited person declines | no |
| `confirmed_org` | reserved for Phase 3, nothing sets it | yes |

"Public" also needs `is_public`, a linked profile, and that profile being public. Everyone else
sees a credit only if they are the credited person or the one who added it.

## Confirmation links (exact semantics)

- `create_credit_invite(credit_id)`: only the person who added the credit, only while it is
  `pending`. Returns the open token for that credit, or a new one (64 hex characters from two
  `gen_random_uuid()` values, 244 random bits). Tokens live 30 days.
- `get_credit_invite(token)`: signed-in only. Returns production title and year, role, the name
  typed by the inviter, who added it, and the state `open`, `used`, `expired` or `yours` (you
  made this link).
- `redeem_credit_invite(token, accept)`: signed-in only. Refuses a used or expired token, the
  inviter's own token, a credit that is no longer `pending`, and a credit that already belongs to
  a different profile. Accept: attaches the credit to the caller when it had no profile, sets
  `confirmed_colleague`, `confirmed_by = added_by`, `confirmed_at = now()`. If the caller already
  holds that production and role, the existing credit is confirmed instead and the placeholder is
  marked `declined`. Decline: sets `declined` and does not attach a name-only credit to the
  caller. Either way the token is spent.

## Screens

As listed in the brief: nav (This week, People, Me), `/`, "I'm in this", `/p/[id]`, `/p/new`,
`/c/[token]`, `/me`, `/a/[handle]`, `/policy`. `/profile/edit` redirects to `/me`. Routes for
Around and Discover stay, out of the nav.

## Verification

```
npm run build
npm run lint
python -m unittest discover -s scripts
python scripts/run_rls_tests.py      # needs Docker; uses a throwaway local Postgres
```
