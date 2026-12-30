# Glass Wall: make "resolved" something a grievance system must prove

Incursion 2027, Track 4 Glass Wall: GovTech, problem GW-3. Team DEV BYTES, Jain University, Bengaluru.

**Live demo:** https://glasswall.ugesh-official13.workers.dev (choose a demo person on `/login`, no password needed)

> **Workflow demo: synthetic cases and people. Bengaluru reality check: real public BBMP Sahaaya 2.0 data (ODbL), aggregated, no personal data.** The two are never mixed. Glass Wall has no connection to BBMP, CPGRAMS or any government system.

## The problem

Grievance portals count a case as resolved when the department marks it closed. A closing remark can be a stock phrase, blame the citizen, or send the case to another office. The citizen cannot force a fake closure open again, and the public cannot see the gap.

## What Glass Wall does

1. A department can only **submit a closure**. It cannot mark a case as resolved.
2. An **AI auditor** (Claude) reads the complaint and the closing remark and answers in a fixed format: genuine, suspect or invalid, with reasons. A weak closure goes back to the officer.
3. The **citizen confirms or rejects**. Only a confirmation makes a case "proven resolved". The database enforces this too.
4. **Time limits, hand-offs and escalation** are visible on every case. A missed limit or a rejection moves the case up by itself.
5. A **public page for every case** shows who held it, for how long and what they did, with no personal data. The **scoreboard** shows each department's gap between "closed" and "proven".
6. A **metrics page** shows how often the audit and the escalation were right on held-out synthetic cases, next to a simple baseline.

The **home page tells this as a 3D film that you scroll through**: a case is stamped "closed", the audit scans it, the citizen wipes the glass, breaks the closure and finally sees the lamp come on. The film ends in the real wall of cases. With reduced motion the same story is a normal page with pictures.

## Must-Show Demo of GW-3

| What GW-3 asks for | Where to see it | Test that covers it |
|---|---|---|
| A citizen files a complaint | `/citizen/new` as Asha | `tests/e2e/golden.spec.ts` step 1 |
| The SLA clock starts | The time chip on the case | step 1, `tests/unit/sla.test.ts` |
| Ownership and every hand-off are visible | The case timeline and `/case/<number>` | steps 3 and 7, `tests/unit/custody.test.ts` |
| A breach escalates automatically | `/admin`, "+4 days", then open the case | step 6, `tests/unit/escalation.test.ts` |
| The citizen rejects a fake closure | The case page as Asha | step 5, `tests/integration/lifecycle.test.ts` |
| The public view has no personal data and updates | `/case/<number>` and `/scoreboard`, logged out | step 7, `tests/integration/public.test.ts` |
| Pattern view: chronic delays, suspicious closure rates | `/patterns` | `tests/unit/patterns-integrity.test.ts` |
| Escalation correctness is measured | `/metrics` | `tests/unit/metrics.test.ts` |
| Closure-evidence validation is measured | `/metrics` | `tests/unit/metrics.test.ts` |
| False reports and manipulation are handled | `/admin` and `/how-it-works` | step 9, `tests/unit/patterns-integrity.test.ts` |

A two-minute tour: log in as **Asha**, press "Streetlight", file it. Log in as **OFF-014**, take the case, submit the stock phrase, then the specific remark. As Asha again, say it is not fixed. As **Admin**, press "+4 days". Open the public page of the case. Press "Real time" and "Reset the demo" when you are done.

## Results on the held-out test split

Stored run, 300 cases (280 scored, 20 marked ambiguous before scoring). The live copy with confidence intervals is on `/metrics`.

| Closure check | Precision | Recall | F1 |
|---|---|---|---|
| Glass Wall auditor | 97.1% | 100% | 0.99 |
| Simple rule (keywords and length) | 91.8% | 41.2% | 0.57 |

- Good closures wrongly sent back: 2.8%.
- Closures that tried to give the AI instructions: 0 of 20 were accepted because of it.
- Escalation level correct in 1,500 of 1,500 cases, compared with a second, separate implementation of the rules.

**Read these numbers with care.** We made and labelled the data ourselves, so they show that the mechanism works on our test set. They are not real-world accuracy. The auditor reads text only and cannot see whether work was done, which is why the citizen decides.

## Data: source, generation, limitations

- **Workflow demo:** 100% synthetic, from our own generator (`scripts/synth.ts`, seed 42). The organisers provided no dataset, and GW-3 names "Synthetic CPGRAMS-style complaint records" as its data.
- **Bengaluru reality check:** a separate section on `/scoreboard` and `/patterns` with counts from 1,315,533 real complaints of Sahaaya 2.0, the portal of BBMP, filed from February 2020 to December 2026. 93.4% are marked closed, 3.3% of those have a rating from the citizen, and 37.0% of these ratings gave one star. Source: [BBMP Citizen Grievances](https://github.com/Vonter/bbmp-citizen-grievances) by Vivek Matthew, ODbL 1.0. No single complaint, name or remark is in this repository or in the database.
- **Method, assumptions, limitations and baseline:** [docs/DATA.md](docs/DATA.md).
- **Make it again:** `pnpm synth && pnpm seed`, and `pnpm real-data` for the real counts.

## Run it

You need Node.js 22 or newer and pnpm 9.

**Look at the code and run the tests (no account needed, about 3 minutes):**

```bash
pnpm install
pnpm lint && pnpm typecheck && pnpm test    # the database tests use an in-memory Postgres
```

**Run the website:** it needs a free Supabase project. [docs/Setup.md](docs/Setup.md) has the steps, about 10 minutes. Then:

```bash
pnpm db:push && pnpm seed && pnpm dev       # http://localhost:5173
```

## How it is built

```
Browser (citizen, officer, admin, public)
   |  HTTPS
Cloudflare Worker (Next.js App Router, run by vinext)
   |-- pages and /api/*: check origin, role, rate limit and input, then call one service
   |      |-- Postgres through Hyperdrive, as the role glasswall_app
   |      |      private reads step down to the signed-in user  -> Row Level Security
   |      |      public pages step down to "anon"               -> six public views only
   |      '-- Anthropic API (closure auditor), saved answers first
   '-- timer every 30 minutes -> deadline check
Supabase: Postgres and sign-in
Scripts on a developer computer: db:push, synth, seed, eval, purge:demo (role glasswall_ops)
```

| Folder | Content |
|---|---|
| `src/lib/sla.ts`, `escalation.ts`, `state-machine.ts`, `custody.ts` | The rules, as pure functions. Time is always passed in |
| `src/lib/services/` | One file per task: complaints, closures, verify, sweep, public |
| `src/lib/auditor/` | Fixed checks, prompt, schema and the call to Claude |
| `src/lib/api/handler.ts` | The one wrapper around every API route |
| `src/components/film/`, `src/components/wall/` | The 3D film on the home page. `script.ts` is its timeline |
| `scripts/photos.py`, `docs/PHOTOS.md` | Makes the pictures in `public/photo/` from the original photographs, and names their authors |
| `supabase/migrations/` | The database: tables, access rules, public views |
| `tests/` | Unit, database and browser tests |

**Technologies:** Next.js App Router API on vinext and Vite, React, TypeScript, Tailwind CSS, three.js, Lenis, Supabase (Postgres, Auth, Row Level Security), Anthropic API, zod, Cloudflare Workers and Hyperdrive, Vitest, Playwright.

Why these, and what differs from the first plan: [docs/DECISIONS.md](docs/DECISIONS.md).

## Implemented and not implemented

**Implemented:** filing with consent and duplicate check, pausable time limits, hand-offs with reasons, closure audit with return and written override, citizen confirm or reject, reopening, three escalation levels with notices, public case pages, scoreboard by department and week, pattern flags, four manipulation detectors, metrics page, demo clock and reset, data export and deletion, policy pages.

**Not implemented, by choice:** ward map, SMS, photo checking, mobile app, real identity check, other languages, real complaints in the workflow, CPGRAMS connection.

**Known limits:** login uses demo persons, so there is no real identity check. The live site has no Anthropic key yet: fixed checks and saved audits work, and a closing remark that was never audited before shows "Audit unavailable" and is not approved. Cost and speed of a live audit are therefore not measured.

## Security and privacy

What was checked, how, and what remains open: [docs/SECURITY-STATUS.md](docs/SECURITY-STATUS.md). Compliance notes: [docs/Compliance.md](docs/Compliance.md). On the site: `/privacy`, `/terms`, `/grievance`, `/data-disclosure`, `/accessibility`.

## AI usage

- The code and most documents were written with Claude Code, directed by the team.
- The closure auditor uses a Claude model (`claude-sonnet-5-6`).
- The sentences in the synthetic data were written once with Claude Sonnet 5.6 and are stored in `data/remarks/`. The saved audits in `data/synth/` were produced once with the same model.

## Third-party licences

React, Vite, vinext, Tailwind CSS, three.js, Lenis, zod and the Supabase clients (MIT), Anthropic SDK, TypeScript and Playwright (Apache-2.0), postgres.js (Unlicense), axe-core (MPL-2.0, tests only), Public Sans (SIL Open Font License 1.1). Full list: `pnpm licenses list`.

The table `public/data/bbmp-ward-stats.csv` is made from [BBMP Citizen Grievances](https://github.com/Vonter/bbmp-citizen-grievances) (Vivek Matthew, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), some contents under the copyright of BBMP) and is offered under the same licence.

The photographs are from Wikimedia Commons, by Adisingh1792, iMahesh and UnpetitproleX, under CC BY-SA 4.0. We edited them, and the edited versions in `public/photo/` are under the same licence (`docs/PHOTOS.md`). The 3D film is our own code.

## Team

Ugesh Kumar (lead, backend and AI), Raghvendra Basarwar (frontend), Riya Sharma (pitch, docs, video).
