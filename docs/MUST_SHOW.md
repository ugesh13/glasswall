# Extra L: docs/MUST_SHOW.md (GW-3 demo checklist, highest priority)

The organisers said on 29 Dec that the demo must follow the "Must-Show Demo" section of the problem statement, including the metrics. This file is the contract. If anything else in this kit disagrees with it, this file wins.

**GW-3 Must-Show Demo, quoted:** "A working complaint-to-closure flow: a citizen files a complaint, the SLA clock starts, ownership and every hand-off are visible, a breach escalates automatically, the citizen rejects a fake closure, and the public transparency view (with no personal information) updates. Show the pattern view that flags departments or officers with chronic delays or suspicious closure rates for review. Measure escalation correctness and closure-evidence validation on synthetic cases, and explain how false reports and manipulation are handled."

| # | What GW-3 asks for | Where it is shown | Test that proves it | Video scene | Live? |
|---|---|---|---|---|---|
| 1 | Citizen files a complaint | `/citizen/new` | F1 | 2 | [ ] |
| 2 | SLA clock starts | SLA chip on the case | F2 | 2 | [ ] |
| 3 | Ownership and every hand-off visible | Timeline and `/case/[ref]` | F3; one `handoffs` row for every change of holder | 3, 7 | [ ] |
| 4 | A breach escalates automatically | Time moves +4 days, L2 appears with no other click | F6 | 6 | [ ] |
| 5 | Citizen rejects a fake closure | Citizen case page | F5 | 5 | [ ] |
| 6 | Public view, no personal information, updates | `/case/[ref]` and `/scoreboard` in a logged-out window | F7; test greps responses for names, emails and phone numbers | 7 | [ ] |
| 7 | Pattern view: chronic delays or suspicious closure rates | `/patterns`: `CHRONIC_DELAY`, `HIGH_REJECTION` | F8 | 8 | [ ] |
| 8 | Measure escalation correctness | `/metrics`, first card | EVAL.md D4 | 10 | [ ] |
| 9 | Measure closure-evidence validation | `/metrics`, second card | EVAL.md D3 | 10 | [ ] |
| 10 | Explain false reports and manipulation | `/admin` integrity panel and `/how-it-works` | INTEGRITY.md | 9 | [ ] |

**Bonus items in GW-3 (optional):** a public page with each department's closure-verification rate (in: a scoreboard column); auto-generated escalation notices (in: a fixed template); multilingual intake (cut).

**Agent instruction:** at the end of M6, M8, M9 and M11, open every row on the deployed link, tick it only if you saw it work, and list what fails in `docs/PROGRESS.md`.

---

