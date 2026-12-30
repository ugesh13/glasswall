# Extra K: docs/SCHEDULE.md (from Tue 29 Dec evening to submission)

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`.

**Rewritten on Tue 29 Dec, 5 PM. Deadline Thu 31 Dec 11:59 PM IST, about 55 hours away. Submit by 6 PM Thursday.** This schedule assumes no application code exists yet. If you have already started, skip what is green and read `docs/CHANGES-29-DEC.md` first.

**Be honest with yourselves:** this is tight. It works only if the coding agent runs tonight, and if Raghvendra can also operate it. Every account must be usable by two people **tonight**.

| When | Owner | Task | Output / check |
|---|---|---|---|
| **Tue 29, by 7 PM** | Ugesh | Create GitHub repo, Supabase, Vercel and Anthropic key (spend limit about $15). Give Raghvendra access. Share secrets through a password manager | Two people can log in to everything |
| Tue 29, 7 PM | Ugesh | Unzip the kit into the repo, paste the Master Kickoff Prompt, make **one real auditor test call** | Call returns a verdict |
| Tue 29, to midnight | Ugesh (agent) | M0 to M3 | Deployed; database tests green |
| Tue 29, evening | Raghvendra | Tailwind tokens, `StatusChip`, `SlaChip`, `AuditCard`, holder bar, `ProofGapBar` against mocks | Branch `ui/components` |
| Tue 29, evening | Riya | Read RiyaBrief, MUST_SHOW and DATA; start the README | Draft README |
| **Wed 30, 8 AM to 2 PM** | Ugesh (agent) | M4 to M6 | Full loop works through the API |
| Wed 30, 8 AM to 2 PM | Raghvendra | Citizen detail, officer detail, public case page | Branch `ui/core` |
| Wed 30, morning | Riya | Policy page copy, voice-over draft | Copy ready |
| **Wed 30, 2 PM** | All | **Checkpoint.** If the loop does not work, cut from the list in Plan.md now | Decision written down |
| Wed 30, 2 to 8 PM | Ugesh (agent) | M7 and M8, first `pnpm eval --split dev --limit 200` | Eval row stored |
| Wed 30, 2 to 11 PM | Raghvendra | Scoreboard, patterns, metrics, admin, landing; wire to the API | Golden path by clicking |
| Wed 30, 6 PM | Riya | Read 30 random synthetic cases and report odd ones (SYNTH.md E5) | Generator fixed |
| Wed 30, night | Ugesh | Freeze the prompt. Run `pnpm eval --split test` **once** | Test numbers stored |
| **Thu 31, 8 AM to noon** | Raghvendra + agent | M10, M11: security prompt, policy pages, golden path three times on the live URL | MUST_SHOW all ticked |
| **Thu 31, noon** | All | **Feature freeze.** Only bug fixes after this | Tag `v1.0-rc` |
| Thu 31, noon to 3 PM | Riya + Raghvendra | Record, export and upload the video; test the link in incognito | Video link |
| Thu 31, 3 PM | Ugesh | Secret scan on full history, make the repo public, final README check | Clean scan |
| Thu 31, 4 to 6 PM | Ugesh or Raghvendra | Fill in the form and **submit.** Save the confirmation | Screenshot in team chat |
| Thu 31, 6 PM to 11:59 PM | Buffer | Portal errors and link fixes only | |

**If Ugesh is offline:** Raghvendra runs the agent using this kit ("continue from `docs/PROGRESS.md`"). **If both are stuck,** keep only what is in `docs/MUST_SHOW.md`, with plain screens. A working core with plain screens beats a beautiful broken one.

**Check-in every 6 hours (text):** "Done / Blocked / Next / Anything I need from you."

