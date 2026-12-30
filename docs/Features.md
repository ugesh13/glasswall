# File 10 of 15: docs/Features.md

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`.

*(Step-by-step build guide for each feature with acceptance criteria.)*

## F1. File a complaint (citizen)
**Build:** zod schema -> route `POST /api/complaints` -> insert complaint with SLA snapshot -> `consent_log` -> event `filed` -> duplicate check (normalised text, trigram or token overlap, threshold in code constants) -> return ref no. **UI:** `/citizen/new` form with the unchecked consent box.
**Accept:** invalid input returns 422 with field errors; ref no format `GW/<year>/<DEPT>/<6 digits>`; rate limit returns 429 on the 6th complaint in an hour; consent row exists; event exists.

## F2. SLA clock
**Build:** `elapsedMs(complaint, now)`: use `end = sla_stopped_at ?? now`, then `(end - sla_started_at) - paused_total - (end - paused_at if paused)`. `slaState` returns percent used, remaining, breached flag, paused flag. UI chips from this one function.
**Accept:** unit tests: running, paused, resumed, breach, hand-off no reset, reopen gives half-SLA clock.

## F3. Ownership and hand-offs
**Build:** assign/hand-off endpoints write `handoffs`, update `owner_id`, log event with reason. Only same-department targets.
**Accept:** hand-off without reason is 422; cross-department target is 403; ownership history lists all hops in order; SLA percent unchanged by the hop.

## F4. Closure submission + Claude auditor
**Build:** closure endpoint inserts `closures`, runs deterministic pre-checks (empty, under 20 chars, exact duplicate of another closure in the last 100) which can short-circuit to `invalid` with reason codes **without** an LLM call, then calls the auditor per `docs/AUDITOR.md`. Writes `closure_audits`. Sets next status by verdict.
**Accept:** "Action taken. Closed." returns suspect or invalid; a specific remark with evidence returns genuine in the demo cases; malformed model output retried once then `unavailable`; the officer never sees a raw model error.

## F5. Citizen verification
**Build:** verify endpoint inside a DB transaction: insert `citizen_verifications`, update status, set `proven_at` on confirm, trigger escalation on reject, log events.
**Accept:** non-owner gets 404; second verify on the same closure is 409; officer token is 403; DB trigger blocks direct status update; verification after the window is 409.

## F6. Auto-escalation
**Build:** `computeEscalations()` pure function; sweep applies actions with `insert ... on conflict do nothing`; owner selection: L1 supervisor of the department, L2 the supervisor with `is_head = true`, L3 has no account (`to_owner = null`, shown as "Nodal grievance officer"). Every owner change also writes a `handoffs` row with its `kind`.
**Accept:** idempotent (run sweep twice -> same rows); never downgrades; paused cases do not escalate; L3 sets a public flag.

## F7. Public scoreboard
**Build:** views; `/api/public/scoreboard`; server component page with `dynamic = "force-dynamic"` so a rejection shows up on the next load. Add `/case/[ref]` in the same step. ProofGapBar component.
**Accept:** reject a closure, reload once, the numbers change; the case page lists every holder and the hours add up; totals equal the sum of rows; matches a hand-computed fixture of 20 cases; page contains no emails or 10-digit numbers.

## F8. Pattern flags
**Build:** `pattern_flags` job in the sweep, thresholds as named constants in `lib/patterns.ts`, min n = 15, similarity for boilerplate via normalised text + Jaccard on 3-word shingles.
**Accept:** fixtures: a slow department gets `CHRONIC_DELAY` and a punctual one does not; a department seeded with 40% copied remarks is flagged; one with 5 closures is not flagged regardless of numbers.

## F9. Metrics page
**Build:** reads `v_public_metrics`; renders confusion matrix, P/R/F1 with CIs, baseline comparison, escalation correctness, integrity, caveat card.
**Accept:** with an empty table shows "No evaluation has been stored yet"; numbers match `eval_runs.results` exactly; caveat card always visible.

## F10. Integrity panel (anti-manipulation)
**Build:** detectors per `docs/INTEGRITY.md`; admin panel list with Dismiss/Confirm.
**Accept:** each detector has a seeded positive and negative fixture and a test; flags never auto-punish (they only appear for human review).

## F11. Policy pages and consent
**Build:** pages from `docs/Compliance.md` drafts; footer links; consent versions in `consent_log`.
**Accept:** every public page has footer links and the synthetic banner; submit button blocked until consent is ticked.

## F12. Landing + glass wall visual (2D first)
**Build:** tile grid from `/api/public/complaints?limit=120`; each tile a `div` with state class; hover shows ref no and status.
**Accept:** works with keyboard focus, text alternative, no layout shift; 3D is P2.

