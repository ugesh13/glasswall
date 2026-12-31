# Bug sweep, 31 December 2026

**What was checked:** every file of the project was read once in full (source, migrations, scripts, tests, settings, documents). Then came a review of all changes since the tag `pre-final`, a security review of the same changes, the advisors of Supabase, and the browser tests. Line numbers are those of `pre-final` (`42d7d3c`), before the fixes.

**How we know that the tests are real:** we ran the new tests for the bugs 1 to 19 against the old code in a separate copy. 45 of them failed there, and all of them pass now. The tests for 20 to 23 were written and seen failing before the fix. Where a bug has no such test, the last column says how it was checked.

## Fixed

| # | Where | What was wrong | How it was found | Test that failed first |
|---|---|---|---|---|
| 1 | `src/lib/services/sweep.ts:18,185` | Two full deadline checks at the same moment wrote the pattern flags twice (64 instead of 32) | Two checks started together against the real database | `health.test.ts`: "a full check locks the settings row…" |
| 2 | `supabase/migrations/0010`, `src/lib/services/admin.ts:22` | A demo reset and a visitor's action could block each other, and the database stopped one of them ("deadlock detected") | Reset during another session's action | `health.test.ts`: "a reset waits for running actions…" (migration 0018) |
| 3 | `src/lib/services/admin.ts:15-18` | "Next day" pressed twice at once could move the clock by one day only | Reading, then two presses together | `health.test.ts`: "moving the clock locks the row…" |
| 4 | `supabase/migrations/0004_public_views.sql:15,64` | The date filter of the scoreboard and the weekly chart cut days at 05:30 in the morning, because they used UTC | A case filed at 01:00 IST landed on the day before | `public.test.ts`: "cuts days and weeks in India…" |
| 5 | `src/lib/services/admin.ts:26` | A reset did not clear the counter for complaints by phone, so the next demo could stop with "too many complaints" | Reading | `public.test.ts`: "reloads the snapshot, shifted to now…" |
| 6 | `src/lib/services/closures.ts:50` | One visitor could use up all audits of the day for everybody, and the count did not follow the day of Cloudflare | A loop with one browser | `audit-budget.test.ts` (5 tests) |
| 7 | `src/lib/api/limits.ts:28` | A visitor with IPv6 got a new limit with each new address, and one connection has billions of them | Reading, then two addresses of one connection | `audit-budget.test.ts` (unit): "counts an IPv4 address as it is…" |
| 8 | `src/components/voice/speech.ts:69,91` | A missing microphone, a blocked one and a lost network gave the same sentence. When the browser never answered, the call waited for ever | Every error of the browser's speech recognition, one by one | `speech.test.ts` (8 tests) |
| 9 | `src/components/voice/call-panel.tsx` | With Turnstile switched on, a call that failed to start could not be started again, because each proof counts only once | Reading | Checked in Chrome with Cloudflare's test keys on 31 Dec: the first start was made to fail, a new check appeared, and the second start worked (201) |
| 10 | `src/components/forms/draft-actions.tsx:17`, `draft-list.tsx:8` | The page said "Approve and send" for an e-mail that is never sent | Reading | Golden path: "Approved, not sent" |
| 11 | `src/lib/scrub.ts:2` | 14 ways to write a private detail in India were not removed from public text: spaced mobile numbers, Hindi and Kannada digits, UPI, voter ID, passport, vehicle and others | A list of 23 formats | `text-scrub.test.ts` (14 tests) |
| 12 | `src/lib/auditor/input.ts` | Phone numbers and ID numbers that somebody typed were sent to the model | Reading | `text-scrub.test.ts`: "contains no phone number, address or ID…" |
| 13 | `src/lib/api/handler.ts:65` | A request was read completely before its size was checked | A body of 5 MB | `routes.test.ts`: "stops reading a request that is far too large…" |
| 14 | `.github/workflows/ci.yml:14-17`, `scripts/check-bundle.mjs` | The GitHub checks never built the site, and the search for secrets in the build did not know three of our secrets | Reading | The build is now part of the checks |
| 15 | `scripts/purge-demo.ts:10`, `db-push.ts:8`, `eval.ts` | Three scripts that write did not check which database they were connected to | Reading | `dev-database.test.ts` (2 tests) |
| 16 | `docs/Setup.md`, part B | Nobody outside the team could follow it: our project was fixed in the code | Reading, then the scripts with another project name | `dev-database.test.ts` |
| 17 | `pnpm-lock.yaml` | Two new security notices for `ws` (high, published on 30 Dec). Only in the local development server | `pnpm audit` | `pnpm audit` is clean again |
| 18 | `tests/integration/retention.test.ts:37` | The test accepted any error, so it could pass for the wrong reason | Reading | The test now names the error |
| 19 | `src/lib/ai/` | When the model was too slow or its free amount was used up, the site asked again up to three times, and the officer waited | Slow and empty answers in a test | `ai-providers.test.ts` (2 tests) |
| 20 | `src/app/*/loading.tsx` of the public pages | Without JavaScript the scoreboard, a department, the patterns, the metrics and a public case showed only grey boxes. The text was in the page, but hidden until a script moved it | Every public page in Chrome with JavaScript switched off | `pages.spec.ts`: "every public page can still be read" |
| 21 | the same files | An address of a case or department that does not exist answered 200 instead of 404 | `curl` | `pages.spec.ts`: "an unknown case or department answers 404" |
| 22 | `src/lib/db/meter.ts` (new on this branch) | `Server-Timing` on pages always said "0 queries", because a page sends its headers before it reads the database | Reading the header on the live site | `meter.test.ts`: "stands on finished answers only…" |
| 23 | `src/components/forms/sheet.tsx:17` | After Escape in a dialog, a very quick second press on its button was lost: the page still believed that the dialog was open | The new keyboard test, once on the live site | `keyboard.spec.ts`: Escape and the button again |

The largest group is documents: 34 of them described the plan of 29 December in places where the system had changed. They were corrected or marked as a record of their day (commit `83aeca4`).

## Leads that we checked and rejected

| Lead | Result |
|---|---|
| A demo reset and the deadline check could block each other | No. Both lock the settings row first (migrations 0008, 0010, 0018) |
| The link "Open in my mail app" could be too long for a mail program | No. 78 real drafts give 908 to 1,078 characters |
| `Server-Timing` shows the number of queries. Could it reveal that somebody else's case exists? | No. A foreign case and an invented number need the same number of queries and give the same answer |
| After "Approve" by keyboard, the focus falls to the page | True, but harmless. In Chrome the next press of Tab goes to "Open in my mail app", which is the next step. The same holds for "I have seen this escalation". Not changed on the last day |
| Clearing the cookies gives a new share of audits | Only up to the share of the network. This is wanted: one lab may sit behind one address |
| Supabase: "seven views with the rights of their owner", "public functions" | Wanted. We asked the database's own address as a stranger: 20 of 20 tables answer 401, and only the 7 public views can be read. Nothing can be written |
| Supabase: foreign keys without an index, unused indexes, several read rules per table | Small tables, no slow query found. No change on the last day |

## Small finding that needs a person

**Sign-up is open in Supabase's own login service**, although our site has no sign-up. We tried what such an account could see: no case, no person, no closure, only the lists of departments, wards and categories. Our site treats it as signed out (`src/lib/auth/claims.ts`). Still, it should be closed: Supabase, Authentication, Sign In / Providers, switch off "Allow new users to sign up". It is a setting in the dashboard, so it is in the checklist for people.

## How the reviews were done

- **Code review:** by Claude Code itself, reading the whole difference since `pre-final`. The installed `/code-review` command belongs to CodeRabbit and would send the private code to another company, so we did not use it.
- **Security review:** the built-in `/security-review`, applied to the same difference. No finding that could be exploited: all database queries use parameters, the address of the timer needs its secret, the e-mail file cannot get extra headers, and no page inserts raw HTML.
- **Not done:** no person outside the team has reviewed the code, and there was no penetration test.
