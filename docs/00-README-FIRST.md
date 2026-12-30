# Read this first (3 minutes)

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`. In particular, the argument "the one thing that is genuinely different" below is out of date, see `docs/MARKET_GAP.md`.

**Who this is for:** Ugesh, while travelling, and any coding agent (Claude Code, Codex) that has to build the Glass Wall prototype with little supervision. **Deadline:** Thursday 31 Dec 2026, 11:59 PM IST on Unstop. Plan to submit by **6 PM**, not 11:59 PM.

## What changed on 29 Dec (version 2)

The organisers confirmed that **they will not provide any datasets**: use public data or your own clearly labelled synthetic data, document it, and still follow your problem statement's Must-Show Demo. GW-3 is not on their list of affected statements, because its own text already says "Synthetic CPGRAMS-style data". So the plan stands. Re-checking GW-3 line by line did find gaps in version 1, now fixed. The full list, with the files to replace, is in `docs/CHANGES-29-DEC.md`.

**If you copied version 1 anywhere, replace the whole `docs/` folder, `CLAUDE.md` and `AGENTS.md`.** Two version 1 errors would have stopped the build: the auditor call was rejected by the API, and the demo reset failed in the database.

## How to use this kit

1. Put the files in a new repo. A zip of every file below, as plain `.md`, comes with this PDF. **Use the zip, not copy-paste from the PDF** (PDF copy-paste breaks line wraps and quotes).
2. Open Claude Code in the repo. Paste the **Master Kickoff Prompt** (section 01). It tells the agent to read `CLAUDE.md` and `docs/` and follow `docs/Plan.md` milestone by milestone.
3. Raghvendra builds the screens from `docs/Design.md` against the API contract in `docs/API.md`. Riya uses `docs/DemoScript.md`, `docs/JudgeQA.md`, `docs/RiyaBrief.md`.
4. Nobody claims a number that `pnpm eval` has not produced. Every metric in the video comes from a stored eval run.

## Where each of your "six documents" lives

| You asked for | File in the repo |
|---|---|
| 1. PRD | `docs/PRD.md` |
| 2. TRD (tech stack, tools, APIs) | `docs/Architecture.md` (this is the TRD) |
| 3. App flow | `docs/AppFlow.md` |
| 4. UI/UX design brief | `docs/Design.md` |
| 5. Backend schema + auth flow | `docs/Database.md` and `docs/Auth.md` |
| 6. Implementation plan | `docs/Plan.md` |

The other 11 of the 15 prompt files (API, Agents, README, Setup, Features, MCP, Integrations, Testing, Debugging, plus the six above) follow. Then the extras: **Must-Show map and Data card (new)**, Security, Compliance, Synthetic data, Closure auditor prompt, Eval spec, Integrity spec, Demo script, Judge Q&A, Riya brief, Submission checklist, schedule to the deadline.

## The honest assessment (you asked for no flattery)

**Rating: 6/10 as it stands. It can reach 7.5 to 8 if the core loop works live and the eval is honest.**

**The 3 most likely reasons this fails, ranked**

1. **Scope against the clock.** The must-have list is 7 features plus an integrity panel, with one backend person who is travelling, and **about two days left**. If the agent builds breadth first, you will submit 8 half-working screens. The kit is ordered so the **closure loop works end to end first** (file, close badly, auditor flags it, citizen rejects, auto-escalation, scoreboard moves). Everything else is cut in a fixed order if you fall behind (see `docs/Plan.md`, "Cut order").
2. **The metrics are self-graded.** You write the synthetic data, you write the labels, then you report precision and recall on them. A sharp judge will say "of course it scores well, you wrote the answer key." The defence is not a bigger number. It is: a held-out test split frozen before prompt tuning, a dumb baseline to beat, hard and adversarial cases in the data, confidence intervals, and a plain statement that these are not real-world accuracy figures.
3. **It looks like something that already exists.** CPGRAMS already has a feedback and appeal step. BBMP Sahaaya 2.0 already has rating, reopen, escalation. If your pitch is "we added rating and reopen," you lose. The one thing that is genuinely different is the **rule that "resolved" is a state the system must prove, never a status the department can set**, plus a public view of the gap between "closed" and "proven." Say that in the first 20 seconds.

**Best existing alternative, and why people pick it:** CPGRAMS itself (and city apps like Sahaaya). It is live, official, and has real citizens and real data. Judges may ask why a prototype beats a deployed system. The honest answer is that it does not; it shows a specific missing mechanism that the deployed system could adopt.

**The hard question you are probably avoiding:** *If a department has no incentive to adopt a system that publicly shows its fake closures, who actually installs this, and what is the first real data you would get without their permission?* Have an answer before the finale. The kit's answer is in `docs/JudgeQA.md` (Q3), and it is a plan, not a proof.

**The one thing that is genuinely strong:** the problem statement GW-3 asks for almost exactly this ("make resolved something a grievance system must prove"). You are not stretching an idea to fit. That is rare, and it makes your problem-understanding score easy if the demo is clean.

## What is deliberately NOT in the build (and why)

| Cut | Why it was cut |
|---|---|
| Ward **map** | Looks good, costs a day. Zones still appear in the pattern view, because GW-3 names wards |
| SMS / WhatsApp notifications | Needs paid gateways, DLT registration; no way to test before the deadline |
| Photo-compare AI (before/after) | Needs real photos, GPU/vision cost, and risks a flaky demo; auditor works on text + metadata only |
| Mobile app | Responsive web is enough; judges see a laptop |
| Real OTP / Aadhaar / DigiLocker login | Needs integrations and real PII; we use 6 seeded demo personas |
| Multi-language UI | A GW-3 bonus, not required. Translation checking takes a day; named as a roadmap item |
| Real BBMP / real complaint data | GW-3 says "Synthetic CPGRAMS-style data", and the 29 Dec rules ban real personal data. Synthetic is the intended choice, not a shortcut |
| Our own field test of real complaints | Same rule, and no time. It is future validation, not a built feature |
| Real integration with CPGRAMS | No public write API; the prototype only imitates its data shape |

If anyone writes "we integrate with CPGRAMS" or "we tested on real complaints" in the README, the video, or the form, **delete it.** It is false for this prototype and an in-depth code audit will show it.

## Facts to double-check (mark [NEEDS VERIFICATION] in your head)

The model ID and price come from Anthropic reference documentation dated 10 Dec 2026; still make one test call. Library versions, Vercel and Supabase free-tier limits, cron limits, and the DPDP dates quoted in `docs/Compliance.md` all change. The kit never hard-codes them except as environment variables. Check each once on the day you set up.

