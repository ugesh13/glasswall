# Extra N: docs/CHANGES-29-DEC.md (what changed from version 1)

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`.

**Fastest safe way to update:** replace the whole `docs/` folder, `CLAUDE.md`, `AGENTS.md` and `README.template.md` with the ones in the new zip. Keep your own `docs/PROGRESS.md` and `docs/BLOCKERS.md`.

## If you have not started building
Use version 2 only. Delete version 1.

## If you have already started from version 1
| Area | What was wrong or missing | Replace |
|---|---|---|
| **AI auditor** | Version 1 told the agent to force a tool call and set temperature 0. Claude Sonnet 5.6 rejects both, so every audit would have failed. Now uses structured outputs | `AUDITOR.md`, `Integrations.md`, `Debugging.md` |
| **Database** | An old confirmation could prove a reopened case; demo reset failed; citizens could insert complaints directly with a faked status; some tables had no access rules; a second breach after a reopen was dropped | `Database.md` |
| **Public case page** | GW-3 wants a public record of who held a case, for how long and what they did. Version 1 had only a scoreboard. New page `/case/[ref]` | `PRD.md`, `AppFlow.md`, `API.md`, `Design.md` |
| **Chronic delay flag** | GW-3 names it; version 1 had no such flag. Zones added too | `PRD.md`, `SYNTH.md`, `Features.md` |
| **Automatic escalation** | Needed a button press in version 1. Now runs when time moves | `API.md`, `AppFlow.md`, `Features.md` |
| **Public view updating** | Was cached for 60 seconds, so the change would not show in the video | `Features.md`, `AppFlow.md` |
| **Data documentation** | New organiser rule | `DATA.md` (new), `SYNTH.md`, README |
| **Demo and schedule** | Script now follows the Must-Show Demo in order; schedule restarts from Tuesday evening | `DemoScript.md`, `SUBMISSION.md`, `SCHEDULE.md`, `Plan.md` |

**Database already created from version 1?** Do not patch it. It holds only synthetic data, so drop it and run the new migrations from the start.

**Paste this to the agent if code already exists:**

```text
The docs/ folder was replaced with version 2 on 29 Dec. Read docs/CHANGES-29-DEC.md,
docs/MUST_SHOW.md, docs/Database.md, docs/AUDITOR.md and docs/API.md. Compare the current code
with them. List every mismatch in docs/PROGRESS.md in this order: database, auditor, escalation,
public case page, pattern flags, data. Fix them in that order, one commit each, with tests.
The database holds only synthetic data: rebuild it from the new migrations.
Do not start new features until this list is empty.
```

## Not changed
The idea, the stack, the design direction, and the security and legal prompts (apart from a count of public views).

## Not tested
The database script was run on a plain Postgres 16 with stand-ins for Supabase's login system, not on a real Supabase project. The auditor code was type-checked but never sent a real request, because no API key was available. Test both first.

