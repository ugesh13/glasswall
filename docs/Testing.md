# File 14 of 15: docs/Testing.md

## Test pyramid for this project

| Layer | Tool | What | Must exist before submission |
|---|---|---|---|
| Unit | Vitest | Rules, text cleaning, audit, voice dialog, microphone, wards, e-mail file, settings | Yes |
| Integration | Vitest with PGlite, a real Postgres in memory, and all our migrations | Access rules, triggers, every route with every role, whole life of a case, limits, reset | Yes |
| E2E | Playwright | Golden path on local and on the live URL | Yes |
| Accessibility | `@axe-core/playwright` | 6 key pages, no critical or serious | Yes |
| Eval | `pnpm eval` | Auditor, escalation, integrity on synthetic data | Yes (EVAL.md) |
| Security | gitleaks + manual list | SECURITY.md checklist | Yes |

## Must-have unit cases (copy into test names)

**SLA:** running 50%; breach at 100%; paused excluded; resumed adds correctly; hand-off does not reset; reopen starts a 50% clock; urgent 48 h.
**Escalation:** L1 at 100%, L2 at 150%, L3 at 200%; paused none; already-escalated no duplicate; reject first -> L1; reject second -> L2; sweep twice idempotent; never downgrades.
**State machine:** officer cannot go to `resolved_confirmed`; citizen cannot submit closure; invalid transitions 409; expired window blocks verify.
**Auditor schema:** valid output passes; verdict outside enum fails; score 101 fails; extra keys rejected; `genuine` without `SPECIFIC_ACTION` fails; `suspect` with only positive codes fails; any `stop_reason` other than `end_turn` is a failure.
**Scrub:** removes 10-digit phone, +91 numbers, emails, 12-digit Aadhaar-like numbers, PAN-like strings; does not touch pole numbers, dates, case numbers or ward numbers (`tests/unit/text-scrub.test.ts`).
**Integrity:** each detector positive and negative fixture.

## E2E golden path (Playwright, `tests/e2e/golden.spec.ts`)

Citizen files -> officer assigns -> hand-off with reason -> closure with weak remark shows Suspect -> resubmit with specifics shows Genuine -> citizen rejects -> case reopens with L1 badge -> admin advances 4 days -> L2 shows without another click -> logged-out `/case/[ref]` shows every holder -> scoreboard numbers changed -> `/metrics` renders a stored run. Run it with `DEMO_FALLBACK_AUDITS=true` so it is deterministic.

## The other browser tests

| File | What |
|---|---|
| `tests/e2e/pages.spec.ts` | Every public page and every role at 1440 and 320 px: loads, no sideways scrolling, axe without critical or serious findings |
| `tests/e2e/call.spec.ts` | A complaint by voice until the e-mail draft after a "no", with typed answers and with a stand-in for the speech recognition, a lost answer, the simulator, every microphone error, and `/call/check` |

They run in this order: sign-in, pages and calls, golden path. The site allows 10 sign-ins a minute per network, so wait a minute between two runs.

## What not to test

Do not write tests that mock the auditor and then assert on the mock. Mock only the network edge, and assert on how **our code** reacts to bad model output.

---

