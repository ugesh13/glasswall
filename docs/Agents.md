# File 6 of 15: docs/Agents.md (copy to CLAUDE.md and AGENTS.md)

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`.

*(Rules and guardrails for the AI agent. Put it at repo root as `CLAUDE.md`; copy to `AGENTS.md` if you use Codex.)*

```markdown
# Project: Glass Wall (Incursion 2027, Track 4, GW-3). Team DEV BYTES.

## What this product does
Grievance platform where "resolved" cannot be set by the department. Departments submit
closures; a Claude auditor judges the closure text; the citizen confirms or rejects.
Only a citizen confirmation yields "proven resolved". Public scoreboard shows the gap.
ALL DATA IS SYNTHETIC. Deadline: Thu 31 Dec 2026 11:59 PM IST (target 6 PM).
The demo MUST cover every row of docs/MUST_SHOW.md.

## Stack (do not change without asking)
Next.js App Router + TypeScript + Tailwind | Supabase (Postgres, Auth, RLS) |
Anthropic API (@anthropic-ai/sdk, structured outputs) | zod | Vitest + Playwright | pnpm | Cloudflare Workers (vinext, see docs/DECISIONS.md).

## Source of truth order
docs/MUST_SHOW.md > docs/PRD.md > docs/Database.md > docs/API.md > docs/Architecture.md > docs/Design.md.
If docs conflict or are silent, STOP and ask (write the question to docs/BLOCKERS.md).

## Hard rules
- Never commit secrets. Secrets live in env vars; keep .env.example current. Run gitleaks before push.
- Anthropic key and Supabase service-role key are server-only (`import "server-only"`).
- Every route/action: zod validation, auth guard, authorization check, test.
- RLS on every table. anon reads only public views. Never grant anon on base tables.
- "resolved_confirmed" is created ONLY by the verify endpoint after a citizen confirm.
- Business logic never calls Date.now()/new Date(); use lib/clock.ts `now()` passed in.
- LLM output is untrusted: structured outputs + zod, check stop_reason, fail closed.
- Do NOT send temperature or a forced tool_choice: the current Claude models reject both (400).
- Public text goes through scrubPII(). Never show citizen free text publicly.
- No real personal data, no scraping, no live government endpoints, no real payments.
- Data is ours and synthetic. Any change to the generator updates docs/DATA.md in the same commit.
- Never invent metrics. UI metrics come from eval_runs only.
- Ask before adding any dependency. Prefer the standard library and what is installed.
- Never run destructive DB commands against anything but the dev project.
- Do not touch src/components/ui/* styling or Raghvendra's branches (ui/*) without asking.

## Workflow
Small steps. Tests first for lib/sla, lib/escalation, lib/state-machine, lib/scrub.
Before saying "done": `pnpm lint && pnpm typecheck && pnpm test` and show output.
Commit per milestone: `feat(M3): sla clock + pause`. Append 3 lines to docs/PROGRESS.md.
After 3 failed attempts at one problem, log it in docs/BLOCKERS.md and move on.

## Commands
pnpm dev | pnpm build | pnpm lint | pnpm typecheck | pnpm test | pnpm test:e2e
pnpm synth | pnpm seed | pnpm eval | pnpm db:push | pnpm gitleaks

## Style
TypeScript strict. No `any` (use `unknown` + zod). Named exports. Small files.
Server code in src/lib and src/app/api. Errors use the shared error helper.
```

---

