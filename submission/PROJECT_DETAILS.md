# Glass Wall: project details

**Team DEV BYTES** (Jain University, Bengaluru) | Track 4, Glass Wall: GovTech | Problem GW-3 | Incursion 2027, round 2

**Live demo:** https://glasswall.ugesh-official13.workers.dev (choose a demo person on `/login`, no password)

## Description

A complaint portal counts a case as resolved when the department says so. The closing note can be a stock phrase, and nobody outside the department has to agree. In Bengaluru's public data, 93.4% of 1,315,533 complaints are marked closed, and 3.3% of those have a rating from the citizen.

Glass Wall makes "resolved" something the system has to prove:

1. **The department can only submit a closure.** There is no button for "resolved", and the API has no way to set it.
2. **An AI auditor reads the closing note.** It asks one question: does this text name real work that fits the complaint? An empty note goes back to the officer, with reasons.
3. **The citizen confirms or rejects.** Only a confirmation creates "proven resolved". The database refuses it without one. No answer within 7 days counts in public as "closed, not proven".
4. **A rejection or a missed deadline moves the case up**, through three levels, without anybody pressing a button. A draft of an e-mail to the responsible office is ready for a person to approve.
5. **The public sees who held each case and for how long**, without names and without the text of the complaint. A scoreboard shows the gap between "closed" and "proven" for each department. A pattern page flags chronic delays and suspicious closures for a person to review.

A citizen can also use a helpline in the browser, by voice or typing, without an account. In a second call it asks "Is it really fixed?". A "no" opens the case again and moves it up.

**What is new, and what is not.** Ratings, reopening and escalation exist elsewhere. In September 2026 the city proposed for Sahaaya 3.0 that the citizen confirms before a complaint is closed. We agree with this idea and show it working. We add three things that the report about Sahaaya 3.0 does not mention: what counts when nobody answers, whether the text of a closure is credible, and which departments or officers close suspiciously. Sources: `docs/MARKET_GAP.md`.

## Measured results

GW-3 asks for two measurements. Both are on `/metrics`, with ranges and a simple baseline beside them.

| Measurement | Result |
|---|---|
| Escalation level correct | 1,500 of 1,500 synthetic cases, checked by a second, separately written program |
| Unsupported closures caught (Gemma 4 26B, free, judges on the site) | 135 of 136 held-out cases |
| Honest closures wrongly doubted | 0 of 144 |
| 40 further closures written to be difficult | 38 judged correctly. The two misses were specific remarks about a slightly different problem |
| The held-out cases with a simple keyword rule | 56 of 136 caught, 5 of 144 doubted |

We wrote and labelled these cases ourselves, and a score this close to 100% mostly says that they are easy for current models. It is not real-world accuracy. That is why the audit only advises and the citizen decides.

## Technologies

| Part | What we use |
|---|---|
| Website and API | Next.js App Router API on vinext and Vite, React, TypeScript, Tailwind CSS, zod |
| 3D film on the home page | three.js, Lenis. With reduced motion the story is a normal page |
| Database and sign-in | Supabase: Postgres with Row Level Security, triggers and public views, Auth |
| Hosting | Cloudflare Workers, Hyperdrive, a timer every 30 minutes |
| AI | Cloudflare Workers AI with Gemma 4 26B. Claude can be used instead with one setting |
| Voice | The speech functions of the browser |
| Tests | Vitest with an in-memory Postgres, Playwright with axe, gitleaks, GitHub Actions |

## Implemented

- Filing with consent and a check for duplicates, a time limit that can be paused, hand-offs with a reason
- Closure audit with fixed checks and AI, return to the officer, override with a written reason
- Confirm, reject and reopen by the citizen, three levels of escalation with notices
- Public page for every case, scoreboard by department and week, pattern flags
- Four detectors for manipulation: floods of copies, bursts of rejections, officers who confirm their own work, copied texts
- Metrics page with stored runs and a comparison of models
- Helpline in the browser for complaints and answers, in English and Hindi
- 369 real wards, responsible offices, drafts of e-mails, "me too" for a known problem
- Real public data of Bengaluru, only counts
- Demo clock, demo reset, export and deletion of data, pages for privacy, terms, grievance and accessibility

## Not implemented

A telephone number, SMS and WhatsApp, a map, photo checks, a real login, a mobile app, a website in other languages, any connection to a government system, and the sending of e-mails. The e-mails are drafts, and this site sends nothing.

**Not verified yet:** nobody has used the helpline with a real voice, and no native speaker has checked its Hindi. The website says so.

## Data

- **Workflow demo: 100% synthetic.** Our own generator makes 1,500 cases with a fixed seed, in the style of CPGRAMS records. People, officers and cases are invented. Source, method, assumptions and limits: `docs/DATA.md`.
- **Bengaluru reality check: real public data.** Counts from 1,315,533 complaints of Sahaaya 2.0 (BBMP), February 2020 to December 2026, collected by Vivek Matthew under the Open Database License 1.0. We store only totals per ward, category and year. No single complaint, name or remark is in the project.
- The two are never mixed, and every page carries a label.

## How we used AI

| Where | Model | What it never decides |
|---|---|---|
| Judging a closing note on the site | Gemma 4 26B on Cloudflare Workers AI | Whether a case is resolved. Only the citizen does. When the model does not answer, nothing is approved |
| Sorting a spoken answer into problem, place and time | The same model | What the helpline says. Every sentence is fixed text |
| Writing the sentences of the synthetic data, and the saved audits of the example cases | Claude Sonnet 5.6, once, stored in the repository | The labels. Our generator sets them first |
| Writing code and documents | Claude Code, directed by the team | The idea, the rules and the priorities |

Phone numbers, e-mail addresses and ID numbers are removed before a text goes to the model.

## Licences and credits

- **Public data:** [BBMP Citizen Grievances](https://github.com/Vonter/bbmp-citizen-grievances) by Vivek Matthew, ODbL 1.0. Our table made from it (`public/data/bbmp-ward-stats.csv`) has the same licence.
- **Photographs:** Wikimedia Commons, by Adisingh1792, iMahesh and UnpetitproleX, CC BY-SA 4.0. Our edited versions have the same licence (`docs/PHOTOS.md`).
- **Typeface:** Public Sans, SIL Open Font License 1.1.
- **Software:** React, Vite, vinext, Tailwind CSS, three.js, Lenis, zod and the Supabase clients (MIT), Anthropic SDK, TypeScript and Playwright (Apache-2.0), postgres.js (Unlicense), axe-core (MPL-2.0, tests only).
- **Our own code:** MIT is proposed in an open pull request, and the team still has to confirm it.
