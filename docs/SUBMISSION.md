# Extra J: docs/SUBMISSION.md (checklist)

**Round 2 requirements (organisers' message, 29 Dec):** no datasets are provided; use public or clearly labelled synthetic data; document data source, generation and limitations; no real personal data or payments; the demo must follow the Must-Show Demo section including its metrics; you lose no marks for not having organiser data. **Submit:** demo video 3 to 5 minutes; accessible GitHub repo with source and README with setup; project details (description, technologies, implemented features); live demo link if available. Evaluation: working prototype and functionality; technical implementation and code quality; innovation; architecture and scalability; feasibility and problem relevance. The code gets an in-depth technical assessment.

**Everything to paste is in [`submission/UNSTOP_FORM.md`](../submission/UNSTOP_FORM.md).** The links are in `submission/LIVE_LINKS.md`, the video plan in `submission/VIDEO_PLAN.md`, the answers for judges in `submission/JUDGE_QA.md`.

**Hard gates.** A tick means: proven on 31 December, the evidence is in `docs/FINAL_CHECK.md`. The rest needs a person, with the steps in `submission/HUMAN_CHECKLIST.md`.
- [x] No secret in the full history (`gitleaks`), and `.env.example` complete (fresh clone in an empty folder, `submission/README_FINAL_CHECK.md`)
- [x] README: setup, honesty notes, use of AI, limitations
- [x] `docs/DATA.md` matches the generator, and the README links to it
- [x] The live site loads, every demo person can log in, the golden path passes **three times in a row on the live site**
- [x] `/metrics` shows the stored held-out run, and the numbers in the texts match it (`docs/CLAIMS.md`)
- [x] Policy pages, footer, and the note about synthetic data on every public page
- [ ] **The repository is private.** Make it public or give access (point 10)
- [ ] **No licence yet.** The proposal is an open pull request (`submission/REPO_FOR_JUDGES.md`)
- [ ] **No contact details** on `/grievance` and `/terms` (point 3)
- [ ] The video exists, 3:00 to 5:00, opens in an incognito window, and shows every row of `docs/MUST_SHOW.md` (point 9)
- [ ] Submitted on Unstop, with a screenshot of the confirmation (point 11)
- [ ] A second person opened every submitted link on another device
