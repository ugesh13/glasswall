# Extra J: docs/SUBMISSION.md (checklist)

**Round 2 requirements (organisers' message, 29 Dec):** no datasets are provided; use public or clearly labelled synthetic data; document data source, generation and limitations; no real personal data or payments; the demo must follow the Must-Show Demo section including its metrics; you lose no marks for not having organiser data. **Submit:** demo video 3 to 5 minutes; accessible GitHub repo with source and README with setup; project details (description, technologies, implemented features); live demo link if available. Evaluation: working prototype and functionality; technical implementation and code quality; innovation; architecture and scalability; feasibility and problem relevance. The code gets an in-depth technical assessment.

**Hard gates (all must be ticked by 6 PM Thu 31 Dec)**
- [ ] Repo is public (or access given per the rules), default branch builds, **gitleaks clean on full history**
- [ ] README: setup in 10 minutes, honesty notes, AI-usage disclosure, licences, limitations
- [ ] **`docs/MUST_SHOW.md`: every row ticked on the live link and visible in the video**
- [ ] **`docs/DATA.md` matches the generator that was really used, and the README links to it**
- [ ] `.env.example` complete; no secrets anywhere
- [ ] Live URL loads, every persona button logs in, golden path passes **three times in a row on the live URL**
- [ ] `/metrics` shows a stored test-split run; numbers in the video match the page
- [ ] Policy pages and footer present; synthetic banner on every public page
- [ ] Video 3:00 to 5:00, plays in an **incognito window** from the submitted link, audio clear
- [ ] Project details text pasted (draft below)
- [ ] Submitted on Unstop and the confirmation screenshot saved
- [ ] Second person (Raghvendra or Riya) opens every submitted link on a different device

**Project details draft (edit to match reality; 150 words)**
> **Glass Wall (GW-3)** makes "resolved" something a grievance system must prove. Departments can only submit a closure; they cannot mark a case resolved. A Claude-based closure auditor returns a structured verdict on whether the closure text is specific and consistent with the complaint. The citizen then confirms or rejects; only confirmation creates "proven resolved." Rejections and SLA breaches auto-escalate through three levels, with visible ownership hand-offs and a pausable SLA clock. A public audit trail shows who held each case, for how long and what they did, with no personal data. A scoreboard shows each department's gap between closed and proven, and a pattern view flags chronic delays and suspicious closure rates for human review. A metrics page reports escalation correctness and closure-evidence validation on held-out synthetic CPGRAMS-style cases. **Technologies:** Next.js, TypeScript, Tailwind, three.js, Supabase (Postgres, Auth, RLS), Anthropic API, Cloudflare Workers, Vitest, Playwright. All data is synthetic, produced by our own seeded generator and documented in the repository. Not implemented: ward map, SMS, photo verification, real login, real data.

**Unstop form fields to prepare:** team name DEV BYTES; track Glass Wall: GovTech; PS code GW-3; repo URL; live URL; video URL; the paragraph above.

---

