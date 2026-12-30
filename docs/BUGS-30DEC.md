# Bug sweep, 30 December 2026

What was checked: every file in `src/lib/services/`, `src/lib/api/` and `src/app/api/`, all unit and database tests, the browser tests with axe on every page at two sizes, and the secret scan over all commits (22 commits, no leaks). Line numbers are those of commit `8403d45`, before the fixes. Every fix has a test that failed first.

## Fixed

| # | Where | What was wrong | Test |
|---|---|---|---|
| 1 | `supabase/migrations/0001_core.sql` (table `audit_cache`), `src/lib/services/closures.ts:91,118`, `scripts/seed.ts` | A saved audit was found by the text alone. After a change of model the old model's answer was still served as if the new one had given it | `lifecycle.test.ts`: "keeps one saved answer per model" |
| 2 | `src/lib/auditor/deps.ts` | Without an Anthropic key every new remark was "unavailable" | Phase B: `ai-providers.test.ts` |
| 3 | `src/lib/services/closures.ts:49` | A failed model call used up one of the day's audits. A refused request raised the counter as well | `lifecycle.test.ts`: "gives the day's audit token back" |
| 4 | `src/lib/api/limits.ts:30`, `docs/API.md` | The comment said that a token is given back when the request fails. That is true for `take()` inside the work, not for a route's own `limit`, which has its own transaction on purpose (it also has to stop floods of broken requests). The behaviour stays, the text is now right | `routes.test.ts`: "counts every request against the route's own limit" |
| 5 | `src/lib/env.ts:10` | `DEMO_PASSWORD` was needed even with demo mode off | `env.test.ts` |
| 12 | `docs/API.md` | Said "in-memory token bucket". The counters are in the database and shared by all servers | (text) |
| 13 | `src/lib/services/complaints.ts` (`lockForStaff`, line 51), `src/lib/state-machine.ts` | **New find.** If the server stopped between saving a closure and writing its audit, nobody could ever act on that case again: the retry was offered only after an audit row that says "unavailable". Such a closure now counts as unavailable after 2 minutes | `lifecycle.test.ts`: "lets the officer try again when the server stopped" |
| 14 | `src/lib/services/closures.ts:50` | **New find.** An exception from the model call left the case in the state of number 13 | `lifecycle.test.ts`: "stores unavailable when the model call throws" |
| 15 | `src/lib/services/sweep.ts:22` | **New find.** Rate-limit counters were never deleted. Each one holds a salted hash of a network address, so they grew for ever | `routes.test.ts`: "clears old rate-limit counters" |
| 16 | `src/lib/services/person.ts:13` | **New find.** The data export said "everything stored" but left out the person's own answers to closures | `routes.test.ts`: "includes the answers a citizen gave" |

## Looked at, not a bug

| # | Result |
|---|---|
| 10 | A rejection raises the priority but keeps the hours. `docs/PRD.md`, section 6, asks for exactly this: "The priority label goes up one level for sorting only; it does not change the hours again." |
| 11 | The officer can try again from `closure_submitted` after an unavailable audit. The test existed already ("fails closed when the auditor gives no answer"). Number 13 is the hole beside it |

## Moved to a later phase, or open

| # | State |
|---|---|
| 6 | Name, email and city in `src/lib/site.ts` have to come from the team |
| 7, 8 | Wards, offices and "me too": Phase D |
| 9 | Microphone for `/call` only: Phase E |

## Found on the live site, 30 December, 23:30

| # | Where | What was wrong | Test |
|---|---|---|---|
| 17 | `src/lib/api/handler.ts` | Cloudflare stops a request when the visitor closes or reloads the page. An officer who did that during an audit left a closure without an audit (seen on a real run, attempt 2 of a test case). Every request that changes something now finishes even when the visitor is gone (`src/lib/api/keep-alive.ts`) | `routes.test.ts`: "lets a change finish even when the visitor closes the page" |
