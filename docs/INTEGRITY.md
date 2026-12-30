# Extra F: docs/INTEGRITY.md (anti-manipulation panel)

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`. The four detectors were built with these rules.

The panel flags **for human review**. It never auto-punishes. Each detector has thresholds as named constants, tuned on dev only.

| Detector | Signal | Default rule | Why |
|---|---|---|---|
| `DUPLICATE_FLOOD` | Same citizen, near-duplicate complaint text | 5 or more complaints with Jaccard 3-shingle similarity above 0.8 within 24 simulated hours | False-report flooding |
| `BURST_REJECTION` | Same citizen rejecting many closures quickly | 8 or more rejects within 30 minutes | Malicious or scripted rejection |
| `SELF_CONFIRM` | Confirmation device matches the closing officer's device | `device_hash` equal, or confirm within 60 seconds of closure from the same hash | Officer impersonating citizen |
| `TEMPLATE_TEXT` | Many citizens, near-identical text | 30 or more complaints with similarity above 0.85 across 10 or more citizens in 7 days | Coordinated campaign or bot |

**Panel UI:** counts per detector, table (kind, subject pseudonym, score, evidence snippet from the **scrubbed** text, timestamp), actions Dismiss and Confirm, and a note "A flag is a reason to look. It is not a finding."

**Demo story:** admin opens the panel and shows one flag of each kind from seeded manipulation cases, plus one **clean decoy** that did not fire. That decoy is what makes judges trust the detector.

**Build order:** `DUPLICATE_FLOOD` and `SELF_CONFIRM` first; they answer GW-3's "false reports and manipulation" most directly. The other two are the first thing to cut.

**Be honest in Q&A:** these are simple heuristics on synthetic data. A determined attacker with many accounts would evade them. The real defences are identity verification, rate limits and human review, which are named as roadmap, not built.

