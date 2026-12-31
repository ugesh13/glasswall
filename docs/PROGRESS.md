# Progress log

(The agent appends 3 lines after every milestone.)

**Baseline before the backend work, 30 Dec 2026 23:01 IST, commit `8403d45`:** `pnpm lint` exit 0, `pnpm typecheck` exit 0, `pnpm test` 247 passed (247) in 19 files, 12.57 s. Live version `ebde277b`.

## 29 Dec: M0 to M4, foundation, database, sign-in, rules, complaint flow (`b030a39`)
- Built: schema with access rules, two database roles, pure functions for time limits, states and escalation, services for the whole flow.
- Checked: unit tests for every rule, database tests on an in-memory Postgres.
- Open: nothing.

## 29 Dec: M5 and M6, closure audit, citizen decision, escalation (`5d21e92`)
- Built: fixed checks, auditor with prompt version 2, retry, saved answers, override, 7-day window, deadline check by timer.
- Checked: weak remark returned, specific remark passed, second rejection goes to the department head, escalation exactly once.
- Open: a live call needs an Anthropic key.

## 29 Dec: M7, synthetic data and evaluation (`c6a86eb`, `b22b4c8`)
- Built: 1,500 cases from seed 42, held-out split of 300, baselines, confidence intervals, stored run.
- Checked: precision 97.1%, recall 100%, simple rule 91.8% and 41.2%, escalation 1,500 of 1,500.
- Open: nobody has read the 30 review cases yet.

## 29 Dec: M8 and M9, public views and screens (`788275b`, `e1d5b7f`)
- Built: landing page with the 3D wall, scoreboard, case pages, patterns, metrics, and the areas for citizen, officer and admin.
- Checked: golden path by clicking only, no names or numbers in public answers.
- Open: nothing.

## 29 Dec: M10, hardening (`a88f06b`, `2160acf`)
- Fixed: lost first clicks, tables that a keyboard could not reach, pages widened by long words, one dependency advisory. Added: retention script, auditor tests, CI, secret scan.
- Checked: every page at 1440 and 320 pixels with axe (WCAG 2.2 AA), security table in `docs/SECURITY-STATUS.md`.
- Open: contact details on `/grievance`.

## 29 Dec: M11, live site (`7eea6c7`, `ecb4959`)
- Built: Cloudflare Worker with Hyperdrive and a timer, and a manual GitHub job that tests the live site.
- Checked: all pages and the golden path three times on the live site.
- Open: Anthropic key, contact details, video.

## 29 Dec: M12, 3D film, new look and bug hunt (`146d0f0`, `f256d9d`, `3a067dc`)
- Built: scroll film on the home page with objects from Blender, skyline of glass towers, glass panels, tilting cards, still version for reduced motion.
- Fixed after reading all source files: login page crashed on an odd address, a hidden evidence note was sent to the audit, the skyline snapped flat, its links had a wrong name for screen readers, the login guide named a step that the form refuses.
- Checked: 244 unit and database tests, all pages with axe at two sizes, the film with motion on phone and laptop, 60 frames per second on a laptop with Intel Graphics.
- Live site: every row of `docs/MUST_SHOW.md` was opened and seen working on 29 Dec, version `812acf0a`. Nothing on that list fails.
- On a machine without a graphics card the film may switch to its still version. Two tests now check that this version is complete.
- Open: Anthropic key (only prepared audits work without it), contact details on `/grievance`, video, review of 30 cases.

## 30 Dec: M12, live checks (`444c2c5` and later, live version `7dd3013d`)
- Fixed: a demo reset locked visitors out, one lost download switched the film off, 3D files were fetched again on every visit.
- Checked: 246 unit and database tests, home page during a live reset (22 of 22 loads complete), whole demo with more than 20 open escalations.
- Open: on some networks Cloudflare serves the site from Paris, see `docs/BLOCKERS.md`. Try the network of the demo day beforehand.

## 30 Dec: M12, light look with photographs (`ddcc2f4`, live version `ebde277b`)
- Built: white, navy and teal design on every page, home film with real photographs instead of modelled objects, new scoreboard columns, one typeface. Case numbers are no longer used as link text (finding of an outside audit).
- Checked: 247 unit and database tests. On the live site: 53 page checks (axe at two sizes, film on phone and laptop) and the golden path, then a reset to 1,500 cases.
- Open: Anthropic key, contact details on `/grievance`, video, review of 30 cases.

## 30 Dec: Phase A, bug sweep (branch `feat/backend-30dec`)
- Fixed: 10 bugs, 4 of them new finds, each with a test that failed first. List: `docs/BUGS-30DEC.md`. Migration 0013 is applied.
- Checked: 274 unit and database tests, 53 browser checks with axe (1 skipped by design), golden path against the local server, secret scan over 22 commits.
- Open: contact details for `/grievance`.

## 30 Dec: Phase B, free model for the audit (live version `21c3e26a`)
- Built: one layer for all AI providers, Workers AI with Gemma 4 26B as the live auditor, results per model on `/metrics`. Migrations 0013 and 0014.
- Checked: 300 development cases with two models, both stored in `eval_runs`. A closure typed by hand on the live site was judged by Gemma in 3.4 seconds.
- Open: the one run on the held-out test cases waits for the new free daily amount on 31 Dec, 05:30 IST. Gemini is written but not verified, because we have no key.

## 30 Dec: Phase C, real public data
- Built: "Bengaluru reality check" on `/scoreboard` and `/patterns`, the two-part label on every page, a table to download under ODbL. Migration 0015.
- Checked: 1,316,505 rows counted, the same totals in the database as in the dry run. Tests for the file reader, for empty data and for closed tables.
- Open: nothing.

## 30 Dec: Phase D, wards, offices and ready e-mails
- Built: 369 wards and 13 offices from official pages, "Responsible office" on each case, a ready e-mail with every escalation, "me too" for a problem that somebody else reported. Migration 0016.
- Checked: 329 unit and database tests, axe at two sizes on all changed pages, golden path with ward, office and e-mail against the local server.
- Open: no mail service is connected, so approved e-mails are not sent (`docs/BLOCKERS.md`).

## 31 Dec: Phase E, complaints by voice and the second call
- Built: the helpline on `/call` (speech or text, English and Hindi), the answer "is it really fixed?" with case number and code, a simulator on `/admin`, phone counts on the scoreboard. Migration 0017.
- Checked: 405 unit and database tests, the whole path from the first call to the e-mail draft in Chrome, axe at two sizes, Turnstile with test keys, the real model with English and Hindi sentences.
- Open: nobody has spoken to it with a real voice yet, and no native speaker has read the Hindi texts. There is no telephone number, and the webhook for one is cut (`docs/Phone.md`).

## 31 Dec: Phase B finished and Phase F, documents
- Held-out test of the free model, run once with the locked prompt: Gemma 4 26B caught 135 of 136 unsupported closures and doubted 0 of 144 honest ones (F1 0.996, stored run `9fe3b6bf`). Claude on 29 Dec: 136 of 136 and 4 of 144.
- Written: `docs/MARKET_GAP.md` with links, new parts in README, demo script, judge answers, must-show list, setup guide and security status. Finding to know: Sahaaya 3.0 was announced in Sept 2026 with confirmation before closure.
- Checked: live version `8c8961a2` passed 60 browser tests of every page (axe, two sizes) and of the calls, and the golden path three times in a row. Demo reset afterwards. Supabase's security check shows only the findings explained in `docs/SECURITY-STATUS.md`.

## 31 Dec, final work, parts 1 and 2 (03:45 to 04:40 IST)
- Built: a daily budget for audits with a share per network and browser, a microphone test on `/call/check`, readable errors for every microphone problem, three buttons for a ready e-mail, health warnings, `Server-Timing`, migration 0018. Read every file and corrected the documents that described the plan instead of the system.
- Checked: 18 bugs reproduced and fixed, each with a test where a test is possible (`docs/BUGS-31DEC.md`). Limits of all free plans read on the official pages and compared with our real use.
- Open: a real voice, the Hindi texts, the paid plan (all in `docs/BLOCKERS.md`).

## 31 Dec, final work, part 3 (04:40 to 05:30 IST)
- Built: the folder `submission/` with every text for the form, the video plan, judge answers, links and the list for people. 40 difficult closures as their own run on `/metrics`: Gemma 38 of 40, GLM 35 of 40.
- Checked: every number again (`docs/CLAIMS.md`), a fresh clone in an empty folder, the golden path with the keyboard only, every public page without JavaScript. 23 bugs fixed in total (`docs/BUGS-31DEC.md`).
- Open: what only a person can do (`submission/HUMAN_CHECKLIST.md`).

## 31 Dec, final work, part 4 (05:30 to 06:02 IST)
- Deployed: commit `6658968`, tag `submission-2026-12-31`, version `7c261128`. The version before it had a small fault in dialogs, found by the new keyboard test.
- Checked on the live site: 68 browser tests, the golden path three times in a row, a reset during three other sessions, two closures typed by hand, the timer. One reset at the end (`docs/FINAL_CHECK.md`).
- Open: `submission/HUMAN_CHECKLIST.md`. First: a real voice, contact details, the video, the repository.
