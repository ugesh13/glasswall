# File 1 of 15: docs/PRD.md

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`. The rules for time limits, states and escalation in here are the ones that the code follows.

*(Product Requirements Document. This is your document #1.)*

## 1. One-line product

**Glass Wall makes "resolved" something a grievance system must prove: a department can only submit a closure; only the citizen's confirmation, after an AI audit of the closure, can make a case "proven resolved," and the public can see the gap.**

Hackathon mapping: Track 4 "Glass Wall: GovTech", problem **GW-3** "Close the Loop: Make 'Resolved' Something a Grievance System Must Prove". Team DEV BYTES (Jain University, Bengaluru).

## 2. Problem (what is actually broken)

- Grievance portals count a complaint as resolved when a department marks it "closed." Closure remarks can be copy-pasted ("Action taken, case closed"), can blame the citizen ("complainant not available"), can refer the case elsewhere without fixing it, or can describe a different problem.
- The citizen usually has no strong way to say "this was not fixed" that forces the case back open and up the chain.
- Nobody outside the department can see the gap between "closed" and "actually fixed," so there is no pressure.
- Earlier project research checked some DARPG/PIB grievance figures against PIB PDFs on 11 Dec 2026 (they are in the Round 1 deck: `DEV_BYTES_GW-3_Idea_Submission.pptx`). **Do not put any statistic in the product, README or video unless it is listed in `docs/REFERENCES.md` with its source and the exact period it covers.** Copy those entries from the Round 1 deck; do not retype numbers from memory. Pune and Bengaluru news items are supporting evidence only.

## 3. Users (personas, all synthetic)

| Persona | Who | What they need |
|---|---|---|
| **Citizen** ("Asha", seeded) | Files and tracks a complaint | Say "not fixed" with one tap and see it escalate |
| **Officer** ("OFF-014", seeded) | Handles complaints in one department | See SLA, hand off with a reason, submit a closure that will be audited |
| **Supervisor** (seeded) | Department-level owner | See breaches and escalations, reassign |
| **Admin / Operator** (seeded) | Runs the demo | Advance the clock, run the sweep, review integrity flags, reset |
| **Public visitor** | Journalist, judge, citizen | See the scoreboard and patterns without any personal data |

## 4. Goals, non-goals

**Goals (must-haves, in build order)**
1. Citizen portal: file, track, **confirm or reject** a closure.
2. Officer view: queue, SLA chip, **hand-offs with reason**, closure submission.
3. **SLA clock** (pausable; demo time machine).
4. **Auto-escalation** on breach and on rejection.
5. **Claude closure auditor** with strict JSON output.
6. **Public no-PII views**: scoreboard, a **public audit trail per case** (who held it, for how long, what they did), and pattern flags for departments, pseudonymous officers and zones.
7. **Metrics page**: auditor precision/recall, escalation correctness, on synthetic CPGRAMS-style data.
8. **Anti-manipulation panel** (false reports, floods, self-confirmation, template text).

**Non-goals (cut, see "Read this first" for reasons):** ward map, SMS/WhatsApp, photo-compare AI, mobile app, real OTP/Aadhaar login, multi-language UI, real data, real CPGRAMS integration.

## 5. Core rule: the resolved-state contract

1. Departments (officers, supervisors) can move a case to `closure_submitted`. They can never set `resolved_confirmed`.
2. On `closure_submitted`, the **auditor** runs. Verdict `genuine` lets the case go to the citizen. Verdict `suspect` or `invalid` returns the closure to the officer with reasons (`closure_returned`). The officer can add evidence and resubmit, or **override with a written justification**. Overrides are logged, shown on the pattern view, and the case still needs citizen confirmation.
3. The citizen has a **7-day verification window** (simulated days; admin can advance time). Outcomes:
   - **Confirm** gives `resolved_confirmed` (the only state counted as "proven resolved").
   - **Reject** gives `rejected_reopened`, with an escalation (section 6).
   - **No response** gives `closed_unverified` after 7 days. It is **not** counted as proven.
4. A `resolved_confirmed` case can be reopened by the citizen within 14 simulated days (one time), which counts as a reopen in the scoreboard.

## 6. SLA and escalation policy (this is the spec the tests check)

**SLA hours by priority (calendar hours, simulated):** Urgent 48, Normal 120 (5 days), Low 240 (10 days). Department/category can override via `sla_policies`.

**Clock rules**
- Starts at `filed_at`. Hand-offs do **not** reset it.
- Pauses while status is `pending_citizen_info` (officer asked the citizen for information) and resumes on response. A pause with no reason text is invalid.
- **Stops** when a closure is sent to the citizen (`sla_stopped_at`). Waiting for the citizen never counts against the department.
- On reopen after a rejection, a fresh clock of 50% of the original SLA starts (120 h becomes 60 h). The priority label goes up one level for sorting only; it does not change the hours again.

**Escalation ladder**

| Trigger | Escalates to | Level |
|---|---|---|
| Elapsed SLA ≥ 100% | Department supervisor | L1 |
| Elapsed SLA ≥ 150% | Department head | L2 |
| Elapsed SLA ≥ 200% | Nodal grievance officer, public "SLA failure" flag | L3 |
| Citizen rejects a closure (first time) | Supervisor, case reopened to a different officer than the one who closed it | L1 |
| Citizen rejects a second time | Department head | L2 |
| Auditor says `invalid` and officer overrides | Supervisor notified, flagged on pattern view | L1 (notice) |

**Escalation is automatic.** The sweep runs inside every clock advance, on the cron, and when an officer or admin queue loads. Nobody has to press a button for a breach to escalate; the admin button only exists for debugging. Each escalation also stores a short auto-generated notice from a fixed template (a GW-3 bonus, no AI call).

Each escalation creates one `escalations` row and one `complaint_events` row, exactly once per SLA cycle (idempotent). A case never de-escalates; it only moves up.

## 7. Public scoreboard definitions (must match code and the metrics page)

For each department and a chosen simulated date range:
- **Filed**: complaints created.
- **Proven resolved %**: `resolved_confirmed / filed`. This is the headline.
- **Closed-but-unproven %**: closed by dept but `closed_unverified` or awaiting verification. This is the "proof gap."
- **Citizen-rejected %**: rejected closures / closures submitted.
- **Audit-flagged %**: closures with `suspect` or `invalid` verdict / closures submitted.
- **SLA breach %**: cases that crossed 100% SLA / filed.
- **Closure-verification rate**: `resolved_confirmed / closed by the department`. GW-3 lists this by name as a bonus, so label it with exactly these words.
- **Median hours to proven resolution.**
- **Reopen rate.**

**Pattern flags** (review prompts, **not accusations**; shown only when n ≥ 15 cases to avoid unfair labels; computed for departments, officers and zones):
- `CHRONIC_DELAY`: SLA breach rate above 40%, or median hours held above 1.5 times the all-department median. **GW-3 asks for "chronic delays" by name; this flag is required.**
- `HIGH_REJECTION`: rejection rate above the all-department 90th percentile.
- `BOILERPLATE_CLOSURES`: ≥ 30% of closures share a near-duplicate remark (same normalized text or very high similarity).
- `BURST_CLOSING`: one officer closes ≥ 8 cases within 10 simulated minutes with median remark length under 60 characters.
- `OVERRIDE_HEAVY`: audit overrides above 25% of closures.
- `CLOSE_THEN_SILENCE`: more than 60% of closures end `closed_unverified`.

Every flag shows the numbers behind it and the sentence "A flag is a reason to look, not a finding of wrongdoing."

**Public audit trail (`/case/[ref]`)**: department, category, zone, status, SLA state, the chain of holders (pseudonym, held from, held until, hours) and the list of actions with times. Never shown: citizen name, complaint title or text, comments, hand-off reasons, closure remarks. This page is the direct answer to GW-3's "no public record of who held a complaint, for how long, and what they did".

## 8. What we can honestly claim, and what we cannot

| We can say | We cannot say |
|---|---|
| The prototype enforces that only the citizen can create a proven-resolved state | That the auditor detects fake closures in the real world |
| On our synthetic, labeled test set the auditor scored X (from the stored run) | That X is real-world accuracy |
| The design could be adopted by an existing portal | That any department uses or has agreed to it |
| All demo data is synthetic and labeled as such | That the data comes from CPGRAMS or any real source |

## 9. Success criteria for the hackathon prototype

- **Every row in `docs/MUST_SHOW.md` passes on the live link and appears in the video.**
- The 4-minute demo video shows the whole loop with no cuts hiding a failure.
- `pnpm test` passes. `pnpm eval` produces a stored run. The live link loads the scoreboard in under 3 seconds.
- A judge can click through the live link as citizen, officer and admin using the demo-persona buttons.
- The README lets a stranger run the app locally in 10 minutes, and links `docs/DATA.md` (data source, generation, assumptions, limitations, baseline).

## 10. Out of scope but named as roadmap (do not build)

Real OTP login, multilingual UI, photo-based verification, department onboarding API, integration with an existing portal (CPGRAMS-like) through a read-only adapter, field validation with a partner NGO.

## 11. Open decisions (the agent must NOT silently decide these; ask)

1. Whether to count `closed_unverified` with an audit verdict `genuine` as a softer "audit-supported" band on the scoreboard (default: yes, shown separately, never in the headline).
2. Exact department list for the demo (default: 8 central-style departments in `docs/SYNTH.md`).

