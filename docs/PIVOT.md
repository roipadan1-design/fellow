# Fellow — pivot (opened 2026-12-13)

Current direction. Where this file and an older document disagree, this file wins.
The product is called **Fellow**. The former name is retired.

## Direction under test
A professional network for independent artists in dance, performance and experimental
music, built on **credits**: who did what, in which production, where and when.
The profile is a view over those credits, not the thing the artist fills in first.
This is a hypothesis. It is not proven that artists will enter or confirm credits.

## Decided
- Name: Fellow (owner).
- Start city: Tel Aviv (owner, 2026-12-13). Replaces Kyoto + Tokyo as the first focus.
- Interviews come before design or build. Guide: `docs/research/PIVOT_INTERVIEWS_TLV_HE.md`.

## Not decided
| Question | Note |
|---|---|
| Profiles created from public programmes before the artist signs up | Today public profiles are opt-in only. Needs owner decision and privacy-law advice. |
| Reopening the open-calls Hub | Paused as "coming soon" since 2026-10-20. Research proposes it as the weekly reason to return. |
| Visual art | Research proposes: study, do not launch with it. |
| What happens to the Japan content | Stays in the database; no new work on it until decided. |
| Domain | Still `cue-radar.vercel.app`. |

## Research summary (2026-12-13, owner's research session; mostly search extracts, not re-verified)
- Profile-only networks failed to retain people (Polywork closed; Read.cv and Ello are gone).
- Surviving platforms are tied to jobs/casting or to a record that seekers consult (Operabase, Crew United).
- Operabase and Crew United create entries from documented productions, then let people claim them.
- No commercial platform found joining performing and visual art in one credit graph.
- Israel: audition boards and static directories; no local credit-graph competitor found
  (closed Facebook/WhatsApp groups were not checked).

## Draft core model (proposal, not approved)
Person, Group, Place, Work, Production, Event, Credit (role, source, verification status),
Repertoire item, Availability, Opportunity.

## What is frozen
No schema changes or new features for the pivot until the interviews are summarised and the
owner approves a design. AGENTS.md hard rules still apply.

## Next
1. Owner approves the go/no-go thresholds in the interview guide.
2. 12 conversations in Tel Aviv.
3. Summary, then a design document for owner approval.

## Starting assets (live database, checked 2026-12-13)
401 sources (27 in Tel Aviv), 21 opportunities, 3 upcoming events, 1 profile.
Only Kyoto and Tokyo are active markets, so the live site shows no Tel Aviv content.

## Approval (owner, 2026-12-14)
The freeze under "What is frozen" is lifted **for this scope only** (`docs/specs/SPEC_C_whats_on.md`):
- Structure C, "what's on in the city": This week (`/`), People (`/people`), Me (`/me`).
- Phase 1 (week board and credits) is built on a preview branch. No merge to the live site until
  after the 5 conversations.
- The 7 spec decisions are approved as recommended.
Opportunities returns as a fourth tab in Phase 2. Everything else stays frozen.
