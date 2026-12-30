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

**Project details draft (edit to match reality; about 200 words, shorten it if the form asks for less)**
> **Glass Wall (GW-3)** makes "resolved" something a grievance system must prove. Departments can only submit a closure. An AI auditor checks whether its text is specific and fits the complaint, and sends empty ones back. Then the citizen confirms or rejects, on the website or by voice in a browser call without an account. Only a confirmation creates "proven resolved". Without an answer the case counts in public as "closed, not proven". A rejection or a missed deadline moves the case up through three levels and prepares an e-mail to the responsible office, which a person has to approve. A public page shows who held each case and for how long, without personal data. A scoreboard shows the gap between closed and proven, a pattern view flags chronic delays and suspicious closures for review, and a metrics page reports escalation correctness and closure-evidence validation on held-out synthetic cases. **Technologies:** Next.js, TypeScript, Tailwind, three.js, Supabase (Postgres, Auth, RLS), Cloudflare Workers and Workers AI, Vitest, Playwright. **Data:** all cases and people are synthetic, from our own seeded generator. A separate section shows real public counts of BBMP complaints (ODbL), without personal data. **Not implemented:** telephone number, SMS, map, photo checks, real login, any connection to a government system.

**Unstop form fields to prepare:** team name DEV BYTES; track Glass Wall: GovTech; PS code GW-3; repo URL; live URL; video URL; the paragraph above.

---

