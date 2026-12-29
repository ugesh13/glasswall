# Blockers and open questions

Nothing blocks the demo. These points need a person from the team.

| Open point | Who | Where |
|---|---|---|
| Anthropic API key for live audits, with a spend limit | Ugesh | `docs/Setup.md`, part C |
| Name, email and city for the grievance page and the terms | Team | `src/lib/site.ts`, then `pnpm run deploy` |
| Read 30 random cases and write date, name and findings into `docs/DATA.md`, step 6 | Riya | `data/synth/review-30.md` |
| Choose a licence and add a `LICENSE` file | Team | repo root, `README.md` |
| Decide which internal notes stay in the repo before it becomes public (JudgeQA, RiyaBrief, SCHEDULE, KICKOFF_PROMPT) | Ugesh | `docs/` |
| Decide about the Cloudflare paid plan for the judging days | Ugesh | `docs/Setup.md`, "Good to know" |
| Demo video, and the video link in `README.md` | Riya | `docs/DemoScript.md` |

## Problems that took more than one attempt

- **Lost first click on the live site.** The page was visible at 2.4 s but reacted at 4.8 s. Cause: buttons were shown before the script had loaded. Fixed for all forms, with a test that fails without the fix.
- **Impossible dates in remarks after a reset.** Texts named fixed days while the cases moved. Fixed in the generator and in the reset, see decision 10.
- **Pages got as wide as the longest word.** Found with a complaint that contained a long web address. Fixed in the base styles, with a test.
- **The 3D wall stayed invisible for several seconds on a busy computer.** Its opening counted drawn frames instead of real time. It now follows the clock, draws a coarser picture on slow computers, and falls back to the still wall if even that is too slow (`src/components/wall/pace.ts`, with a test).
- **Demo runs stopped with "Too many complaints".** The limit of 5 per hour counted every request, even a duplicate warning or a typing mistake. It now counts only complaints that were really filed, and the demo reset clears that count.
