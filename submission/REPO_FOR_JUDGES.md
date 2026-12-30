# Before the repository becomes public

**For:** Ugesh. Prepared on 31 December 2026. **Nothing was published.** The repository is private.

## The short answer

Making it public exposes **no secret**. It shows two things you should know about:

1. **Your Gmail address.** It is the author of all commits. That cannot be removed without rewriting the history, and we do not do that. (The name of the live address already shows a part of it.)
2. **Every older version of every file**, also of files that you delete now. The only personal remark in there is that you were travelling. It is removed from the current files.

## What we searched

| Search over all commits of all branches | Result |
|---|---|
| `gitleaks`, full history (10.96 MB) | no leaks |
| Phone numbers | only invented test numbers such as 98765 43210, and one public helpline of a government office |
| E-mail addresses | your commit address, invented ones (`.invalid`, `.test`, `example.com`), and public addresses of offices from official pages |
| Files such as `.env`, keys, dumps | never committed. `.env.example` has no values |
| Settings in `wrangler.jsonc` | The address and the "publishable" key of Supabase and the number of the Hyperdrive connection. All three are made to be public or useless without your account. We tried the key as a stranger: 20 of 20 tables refuse |
| Names | the three team members, as in the README. No names of BBMP staff |

## The internal documents, one by one

| File | Personal? | Embarrassing? | Secret? | Recommendation |
|---|---|---|---|---|
| `docs/MARKET_GAP.md` | no | no. It says openly that Sahaaya 3.0 plans the same first step | no | **Keep.** It answers the first question of a judge |
| `docs/BLOCKERS.md` | first names as owners | no. A list of open points | no | **Keep.** It fits the honest tone |
| `docs/PROGRESS.md` | no | no | no | **Keep.** It shows how the work went |
| `docs/BUGS-30DEC.md`, `BUGS-31DEC.md`, `CLAIMS.md`, `FINAL_CHECK.md` | no | no | no | **Keep.** They are evidence |
| `docs/00-README-FIRST.md` | first names. The remark about travelling is removed | A little: "the 3 most likely reasons this fails" | no | **Move out.** It is a letter to the team |
| `docs/KICKOFF_PROMPT.md` | first name, same edit | no, but it is an instruction to an AI | no | **Move out**, or keep it if you want to show how you work with AI |
| `docs/SCHEDULE.md`, `docs/CHANGES-29-DEC.md` | who works when | no | no | **Move out.** Useless for a judge |
| `docs/RiyaBrief.md` | about one person | A little: what Riya should not say | no | **Move out** |
| `submission/JUDGE_QA.md` | no | **Yes, a little.** Judges would read your prepared answers | no | **Move out** before the interview |
| `submission/VIDEO_PLAN.md`, `HUMAN_CHECKLIST.md`, `UNSTOP_FORM.md`, this file | first names | no, but internal | no | **Move out** |
| `docs/DemoScript.md`, `docs/JudgeQA.md` | no | no. They only point to the new place | no | Move out together with the files above |
| `README.template.md`, `docs/Agents.md`, `docs/MCP.md`, `docs/Plan.md` | first names | no | no | Optional. They describe the plan, not the result |
| `CLAUDE.md`, `AGENTS.md` | first name | They still name Claude as the auditor. That was the plan of 28 December | no | **Keep, and correct that line.** They are your rules for the AI, so we did not touch them |

**Remember:** a file that you move out stays visible in the older commits. That is fine for all files in this table.

**Move out** means: `git rm <file>` on a branch, after copying the files to your own folder. We did not do it, because you asked only for a recommendation.

## The licence (proposal)

There is an open pull request with `LICENSE` and `NOTICE.md`. It is **not merged**, because the choice is yours.

| Part | Proposal | Why |
|---|---|---|
| Our code | MIT | Short, well known, and it fits the libraries we use |
| `public/data/bbmp-ward-stats.csv` | ODbL 1.0 | Required by the source |
| `public/photo/` | CC BY-SA 4.0 | Required by the photographs |
| The synthetic data in `data/synth`, `data/remarks`, `data/stress` | MIT, like the code | It is our own |

Alternative: no licence. Then judges may read the code, and nobody may use it.

## The four commands

Run them in the project folder, after you have decided about the files above. The third one makes the repository public.

```bash
gitleaks git --log-opts="--all" --redact -v .          # must say "no leaks found"
gh pr merge PULL_REQUEST_NUMBER --merge                # only if you agree with the licence
gh repo edit ugesh13/glasswall --visibility public --accept-visibility-change-consequences
gh repo view ugesh13/glasswall --json visibility,url   # must say PUBLIC. Then open the link in an incognito window
```

If you want to keep it private, give the judges access instead: GitHub, Settings, Collaborators, "Add people".
