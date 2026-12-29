# File 9 of 15: docs/Setup.md

*(Run the project locally and deploy it.)*

## Prerequisites

Node.js LTS, pnpm, Git, the Supabase CLI, a Supabase account (free), an Anthropic API key with a small budget, a Vercel account, a GitHub account, gitleaks. **[NEEDS VERIFICATION]** check each tool's current install command.

## Account setup (30 minutes, do this first, tonight)

1. Create the GitHub repo `glasswall` (private for now). Add **Raghvendra and Riya** as collaborators.
2. Create a Supabase project named `glasswall-dev` (single project is fine for a hackathon; label it dev). Save the URL, anon key, service-role key in a password manager. **Share them with Raghvendra through the password manager or Vercel, not WhatsApp.**
3. Create the Vercel project from the GitHub repo. Add env vars from `docs/Architecture.md` section 7. **Make sure at least two team members can deploy**; check whether the free plan allows collaborators, and if it does not, agree who owns the Vercel account on 31 Dec. [NEEDS VERIFICATION]
4. Set a hard spend limit on the Anthropic key (console), and keep it under a small figure you are comfortable with.
5. Put `ANTHROPIC_API_KEY` **only** in Vercel env and the local `.env.local`. Never in chat messages, docs, or the repo.

## Local setup

```bash
git clone <repo> && cd glasswall
pnpm install
cp .env.example .env.local        # fill values
supabase login && supabase link --project-ref <ref>
pnpm db:push                       # applies supabase/migrations/*.sql
pnpm seed                          # personas, departments, policies, synthetic cases
pnpm dev                           # http://localhost:3000
```

## Useful scripts (agent must create these in package.json)

| Script | What it does |
|---|---|
| `pnpm synth` | Regenerates `data/synth/*.json` from seed 42 |
| `pnpm seed` | Loads personas + cases + truth labels into Supabase |
| `pnpm eval` | Runs auditor (cached), escalation, integrity eval; writes `eval_runs`. Options: `--split dev --limit 200`, `--split test` |
| `pnpm test` | Vitest |
| `pnpm test:e2e` | Playwright against local dev |
| `pnpm gitleaks` | Secret scan on repo and history |
| `pnpm db:push` | `supabase db push` |

## Deploy checklist

1. Push `main`. Vercel builds. 2. Confirm env vars in Vercel. 3. Run migrations on the Supabase project. 4. `pnpm seed` against the deployed project (once). 5. Open `/api/health`. 6. Log in as each persona on the live URL. 7. Record the demo against the **live** URL, not localhost.

## Known operational gotchas

- Supabase free projects may pause after inactivity. Open the app the day before and on 31 Dec morning. [NEEDS VERIFICATION]
- Vercel cron on the free plan may be limited to daily runs. The admin "Run sweep" button is the demo path; cron is a bonus. [NEEDS VERIFICATION]
- Anthropic rate limits and key budget: keep `AUDIT_DAILY_CAP` and cached audits on.

