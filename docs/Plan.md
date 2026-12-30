# File 8 of 15: docs/Plan.md

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`.

*(Implementation plan: the exact build order. Your document #6.)*

**Rule:** one milestone per branch, each ends with passing checks and a commit. Do not start M(n+1) until M(n)'s acceptance checks pass. Owner tags: **[U]** Ugesh or the coding agent on Ugesh's side, **[R]** Raghvendra, **[Ri]** Riya.

| # | Milestone | What gets built | Acceptance checks | Owner | Est. |
|---|---|---|---|---|---|
| **M0** | Foundation | Next.js + Tailwind + TS strict, ESLint, Vitest, Playwright, pnpm scripts, `.env.example`, gitleaks hook, CI workflow (lint, typecheck, test), `CLAUDE.md`, docs copied, empty deploy on Vercel | `pnpm lint typecheck test` green; Vercel URL shows the placeholder page | [U] agent | 1.5 h |
| **M1** | Database + RLS | Migrations 0001 to 0004, seed of departments, categories, SLA policies, 6 personas through Admin API | RLS integration tests (Database.md section 7) pass; anon reads views only | [U] agent | 3 h |
| **M2** | Auth + guards | `demoLogin`, `signOut`, middleware, `requireRole`, `/login` unstyled | Table-driven role test passes; user_metadata edit does not grant access | [U] agent | 2 h |
| **M3** | Domain core (pure logic) | `clock.ts`, `sla.ts` (elapsed with pauses), `state-machine.ts`, `escalation.ts`, `scrub.ts`, zod schemas | Unit tests for every rule in PRD section 6, including pause, reopen 50% clock, idempotent escalation, hand-off does not reset clock | [U] agent | 3 h |
| **M4** | Complaint lifecycle API | `POST /complaints`, detail, assign, handoff, info-request/response, events logging, consent log | E2E API tests: file -> assign -> handoff -> info pause/resume; timeline has each event | [U] agent | 4 h |
| **M5** | Closure + auditor | Closure endpoint, auditor module with structured outputs (AUDITOR.md C3), zod validation, retry-once, cache, fallback, override endpoint | Auditor unit tests with a mocked client (valid, cut-off JSON, `schema_enforcement_failed`, refusal, timeout); one real call confirmed; weak remark returns suspect; resubmit returns genuine | [U] agent | 4 h |
| **M6** | Citizen verify + escalation | Verify endpoint, reject -> escalation + new owner + new clock, window expiry, sweep, admin clock + sweep endpoints | Test: reject escalates L1 once; second reject L2; advance 4 days gives L2 with no button press; expiry gives `closed_unverified`; officer cannot create `resolved_confirmed` (API and DB) | [U] agent | 4 h |
| **M7** | Synthetic data + eval | `synth.ts` (SYNTH.md), seed of cases, `eval.ts`, baseline, bootstrap or Wilson CIs, `eval_runs` write | `pnpm eval` writes a run on the test split; numbers appear in the DB; dev vs test separation verified | [U] agent | 5 h |
| **M8** | Public views + scoreboard API | Views, `/api/public/*` including `/cases/:ref`, pattern flag job with `CHRONIC_DELAY` and zones, integrity detectors | `/api/public/scoreboard` matches a hand-computed fixture; flags honour n >= 15; no PII in responses (test greps for emails, phones, names) | [U] agent | 4 h |
| **M9** | Screens (parallel, against mocks first) | All screens in AppFlow.md in this priority: citizen detail, officer detail, public case page, scoreboard, patterns, metrics, admin, landing, others | Golden path works by clicking only; axe has no critical issues on 6 key pages | [R] | 12 h over days |
| **M10** | Integrate + harden | Wire UI to real API, rate limits, security headers, SECURITY.md audit pass, compliance pages | `docs/SECURITY.md` checklist all ticked; policy pages live; no console errors | [U] + [R] | 4 h |
| **M11** | Demo readiness | Reset script, demo data tuned so the loop shows clean, cached audits for the demo cases, Playwright golden path, deploy | Golden path passes on the **live URL** three times in a row | [U] + [R] | 3 h |
| **M12** | Submission assets | Video, README final, project-details text, repo public, links verified | Submission checklist ticked | [Ri] + [U] | 5 h |
| **P2** | Nice to have | 3D hero, data export/delete endpoints, officer drill-down | Only if M0 to M11 are green | [R] | leftover |

## Cut order if behind schedule (never cut M0 to M8)

1. 3D hero (use the 2D tile grid). 2. `/api/me/export` and delete. 3. Officer pseudonym drill-down page (keep the flag cards). 4. Date-range control on the scoreboard (fixed range). 5. Integrity detectors `TEMPLATE_TEXT` and `BURST_REJECTION`. 6. `closure_returned` override flow (keep the auditor verdict but allow resubmit only). **Do not cut the metrics page or the closure-to-citizen loop. They are the product.**

## Time checkpoints (be ruthless)

- **Tue 29 Dec, midnight:** M0 to M3 done and deployed.
- **Wed 30 Dec, 2 PM:** M4 to M6 done. The closure loop works through the API.
- **Wed 30 Dec, 11 PM:** M7, M8 and the core screens done. First `pnpm eval --split dev --limit 200` stored.
- **Thu 31 Dec, 12 noon:** M10, M11 done. **Feature freeze.** Test-split eval stored.
- **Thu 31 Dec, 12 to 5 PM:** video, README, form. **Submit by 6 PM.**

**Honest arithmetic:** the estimates above add up to more hours than are left for one person. It only fits because the agent does M0 to M8 while Raghvendra builds screens in parallel. If M4 to M6 are not done by Wed 2 PM, start cutting from the list above at once.

## Definition of done (every milestone)

Lint, typecheck and tests green; no new secrets in git; docs/PROGRESS.md updated; deployed preview works.

---

