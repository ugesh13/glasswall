# File 7 of 15: README.md (template; Riya owns the final polish)

*(Overview and guide for the project. Fill the brackets only with facts that are true on 31 Dec.)*

```markdown
# Glass Wall: make "resolved" something a grievance system must prove

Incursion 2027 | Track 4 Glass Wall: GovTech | Problem GW-3 | Team DEV BYTES (Jain University, Bengaluru)

**Live demo:** [URL]   **Demo video:** [URL]   **Round 1 deck:** [optional link]

## The problem
Grievance portals count a case as resolved when the department marks it closed. Closure
remarks can be boilerplate, blame the citizen, or refer the case elsewhere. Citizens cannot
force a fake closure back open, and the public cannot see the gap.

## What Glass Wall does
1. Departments can only **submit a closure**. They cannot mark a case resolved.
2. A **Claude closure auditor** reads the complaint and the closure and returns a strict-JSON verdict.
3. The **citizen confirms or rejects.** Only a confirmation makes a case "proven resolved."
4. **SLA clocks, hand-offs and auto-escalation** are visible on every case.
5. A **public audit trail** for every case shows who held it, for how long and what they did, with no personal data.
   A **public scoreboard** shows each department's gap between "closed" and "proven," plus pattern flags.
6. A **metrics page** reports auditor precision/recall and escalation correctness on a held-out synthetic test set.

## Data: source, generation, limitations
- **Source:** 100% synthetic, written by our own generator (`scripts/synth.ts`, seed 42). The organisers provided no dataset;
  GW-3 asks for "Synthetic CPGRAMS-style data".
- **How it was generated, assumptions, limitations and baseline:** see docs/DATA.md.
- **Regenerate it:** `pnpm synth && pnpm seed`.

## Must-Show Demo coverage (GW-3)
[Paste the table from docs/MUST_SHOW.md with a link and a video timestamp per row. Only list rows that work.]

## Important honesty notes
- **All data is synthetic.** No real people, cases or government data. The data shape imitates CPGRAMS-style
  grievance records; it is not CPGRAMS data and we have no integration with it.
- Metrics are measured on data **we generated and labelled**. They show the mechanism works on our test set,
  not real-world accuracy. See docs/EVAL.md.
- The auditor judges **text and metadata only**. It cannot see whether work physically happened.
  That is why the citizen's confirmation is required.
- Login uses seeded demo personas. There is no real identity verification.
- Built with AI assistance (Claude Code). See AI usage below.

## Tech stack
Next.js, TypeScript, Tailwind, Supabase (Postgres, Auth, RLS), Anthropic API, Vercel, Vitest, Playwright.

## Run locally (about 10 minutes)
See docs/Setup.md. Short version: `pnpm i`, copy `.env.example` to `.env.local`, fill keys,
`pnpm db:push`, `pnpm seed`, `pnpm dev`.

## Demo personas
Citizen Asha, Citizen Ravi, Officer OFF-014, Supervisor SUP-02, Admin. Use the buttons on /login.

## Architecture (one paragraph + diagram)
[paste the text diagram from docs/Architecture.md]

## Features implemented / not implemented
Implemented: [tick only what works on the live link]. Not implemented (by design): ward map, SMS,
photo verification, mobile app, real OTP, multilingual UI, real data, CPGRAMS integration.

## Security and privacy
RLS on all tables, server-only secrets, zod validation, rate limits, security headers, PII scrubber on
public text. See docs/SECURITY.md and docs/Compliance.md. Policy pages: /privacy /terms /grievance.

## Evaluation
Run `pnpm eval`. Latest stored results are on /metrics. Method in docs/EVAL.md.

## AI usage disclosure
Code was written with Claude Code under human direction and review. The runtime auditor uses the Anthropic API.
Synthetic remark variants were generated with Claude once and committed in data/remarks/.

## Third-party licences
Next.js (MIT), React (MIT), Tailwind (MIT), Supabase client (MIT/Apache-2.0), zod (MIT), Inter and JetBrains Mono (OFL).
[Verify with `pnpm licenses list` before submitting.]

## Team
Ugesh Kumar (lead, backend and AI), Raghvendra Basarwar (frontend), Riya Sharma (pitch, docs, video).

## Licence
[Choose and state. MIT is typical.]
```

---

