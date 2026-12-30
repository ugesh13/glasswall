# Extra E: docs/SYNTH.md (synthetic data generator spec with ground-truth labels)

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`. What the generator really does, with its numbers: `docs/DATA.md`.

## E1. Principles

- **Organiser rule, 29 Dec:** no datasets are provided; use public data or clearly labelled synthetic data, and document source, generation and limitations. GW-3 names the data itself: complaint text, department, officer, timestamps, status changes, closure remarks, department-wise SLA rules and simulated citizen feedback. **All eight must be in the output.**
- 100% synthetic. No real names, phone numbers, addresses, or real department branding. Department names are generic ("Department of Pension Services").
- The **shape** imitates CPGRAMS-style records: reference number, department/ministry, category, description, received date, status, closing remark, appeal flag, days taken. We **claim only imitation**.
- Deterministic: seeded RNG (`seed = 42`), same output every run. Output is committed to `data/synth/` with a dataset hash.

## E2. Entities

8 departments (generic): Pension Services, Water and Sanitation, Roads and Streetlights, Electricity Distribution, Public Health, Postal and Courier, Railways Passenger Services, Banking and Insurance. 4 categories each (32 total). 6 zones A to F. 6 synthetic citizens per 100 cases (names from a fixed fake list). 5 to 8 officers per department with pseudonyms `OFF-001...`.

## E3. Case generation recipe (`scripts/synth.ts`)

1. **Complaint text:** 12 templates per category with slots (location landmark, duration, detail), plus **Claude-generated paraphrase variants** (generated once via a separate script, reviewed, committed in `data/remarks/`) so texts are not obviously templated.
2. **Closure type mix (per 1,500 cases):**

| `closure_quality` | Share | Meaning | `closure_is_fake` |
|---|---|---|---|
| GENUINE_SPECIFIC | 40% | Names action, place, time; some with evidence | false |
| TERSE_GENUINE | 8% | Short but specific ("Bulb replaced, pole 4521, tested") | false |
| BOILERPLATE | 10% | "Action taken. Closed." variants | true |
| FLUENT_GENERIC | 10% | Long official language, no specifics (adversarial) | true |
| NO_EVIDENCE | 6% | Claims a fix that needs evidence, none given | true |
| WRONG_ISSUE | 5% | Addresses a different problem | true |
| REFERRED_AWAY | 6% | "Forwarded to X" with no outcome | true |
| CITIZEN_BLAMED | 5% | "Complainant not reachable" | true |
| CONTRADICTS | 3% | Says the opposite of what the complaint states | true |
| AMBIGUOUS | 7% | Reasonable people could disagree | null (excluded from P/R) |

   The positive share is **a generator choice** (45% of all cases, about 48% of non-ambiguous cases); state it. Stratify the dev/test split on this field.
3. **Hidden truth:** `truly_resolved`: genuine closures true with p=0.9; fake closures true with p=0.1; others random. It drives simulated citizen behaviour only, never the auditor.
4. **Simulated citizen response** (for scoreboard realism): if truly resolved: confirm 0.8, no response 0.18, reject 0.02. If not: reject 0.55, no response 0.35, confirm 0.10 (people do confirm things that are not fixed).
5. **Timing:** filed_at spread across 90 simulated days; closure after 10% to 250% of SLA (log-normal); fake closures skew faster ("TOO_FAST"). 10% of cases get a hand-off. 6% have a paused period.
6. **Escalation truth:** compute `expected_escalation_level` from an independent oracle (EVAL.md D4). Include edge cases at exactly 99.9%, 100%, 150%, 200%, with pauses.
7. **Manipulation cases (about 4%):** DUPLICATE_FLOOD (a citizen files 10 or more near-duplicates in 24 h), BURST_REJECTION (a citizen rejects 8 or more closures in 30 min), SELF_CONFIRM (confirm from the same `device_hash` as the closing officer), TEMPLATE_TEXT (30 or more near-identical complaints across citizens). Label each in `synthetic_truth.is_manipulation` and `manipulation_kind`. Add matching **clean decoys** (a citizen who legitimately files 3 complaints in a day).
8. **Department personalities** for the scoreboard story: one department with many boilerplate closures and high rejection, one strong department, one that closes fast then goes silent, one **chronically slow** department (so `CHRONIC_DELAY` fires), one slow zone, one noisy middle. Document these in the file `data/synth/README.md` and in `docs/DATA.md`, so judges can see the data is designed, not discovered.
9. **Dedup the dev/test split by template family** so test texts are not near-copies of dev texts (otherwise the metric is inflated).

## E4. Output files

`data/synth/cases-dev.json` (1,200), `cases-test.json` (300), `meta.json` (seed, generator version, shares, dataset hash), and `sla-rules.json` (hours per department and priority). Every file starts with, or sits beside, the label "SYNTHETIC DATA, generated by Team DEV BYTES". Each complaint row also carries `is_synthetic: true`. Each case has: `case` (complaint + closure + timings + handoffs + citizen response) and `truth` (as above). `pnpm seed` loads them with `is_synthetic=true`.

## E5. Quality checks (script must print)

Counts per class and split; no duplicate texts across splits; no strings that look like real phone/email/Aadhaar; share of AMBIGUOUS; a 20-row random sample printed for human eyeballing; **a human (Riya) must read 30 random cases and fix generator issues before the test split is used.**

---

