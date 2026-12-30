# File 9 of 15: docs/Setup.md

*(Run the project locally and deploy it. Rewritten on 29 Dec for the build as it is: Cloudflare instead of Vercel, two database roles instead of the service-role key.)*

## Prerequisites

Node.js 22 or newer, pnpm 9, Git, and a free Supabase account. For deploying: a Cloudflare account. Optional: [gitleaks](https://github.com/gitleaks/gitleaks) for the secret scan.

## A. Join the existing project (team members, 3 minutes)

1. Get the content of `.env.local` through a password manager. Not through WhatsApp, and never in the repo.
2. `pnpm install`, then `pnpm dev`, then open http://localhost:5173.

The local site and the live site use the **same database**. A reset or a clock change on one is visible on the other.

## B. Start from zero (10 minutes)

1. `pnpm install`
2. Create a Supabase project. Note its **ref** (the first part of the project URL), its **publishable key** (`sb_publishable_...`) and the **pooler host** (Connect, then "Transaction pooler", for example `aws-1-ap-south-1.pooler.supabase.com`).
3. `node scripts/gen-secrets.mjs <ref> <publishable-key> <pooler-host>`
   This writes `.env.local` with new random passwords and prints two verifiers. A verifier is a one-way hash, not a password.
4. Open `supabase/bootstrap.sql`, replace `<APP_VERIFIER>` and `<OPS_VERIFIER>` with the printed values, and run it once in the Supabase SQL editor. Do not commit the filled file.
   The script also writes `DEV_PROJECT_REF=<ref>`. The scripts below change only that project and refuse every other one.
5. Load the database and start:

```bash
pnpm db:push    # applies supabase/migrations/*.sql in order, each file once
pnpm directory  # wards, corporations, offices and helplines
pnpm seed       # demo persons, departments, 1,500 synthetic cases, saved audits
pnpm real-data  # totals of the public data for the "Bengaluru reality check"
# optional: the stored runs on /metrics. They are scored from the saved answers, no model is asked
pnpm eval --split test --store --model @cf/google/gemma-4-26b-a4b-it
pnpm eval --split test --store
pnpm dev        # http://localhost:5173
```

`.env.example` explains every setting. If one is missing, the server stops and names it.

## C. Optional settings of the live site

The site runs without any of these. Plain settings go into `wrangler.jsonc` under `vars` and need a deployment (`pnpm run deploy`). Secrets are set with `wrangler secret put` and work at once. On your computer both go into `.env.local`. Never put a secret into a chat, a document or the repo.

### The model that judges closures

The default is a free one: Gemma 4 on Cloudflare Workers AI. It needs no key. On your computer it needs `pnpm exec wrangler login` once. All local and live audits and calls together share 10,000 neurons a day, and the count starts again at 05:30 IST. When they are used up, the fixed checks and the saved audits still work. Any other remark shows "Audit unavailable" and is not approved.

| To use | Settings | Secret |
|---|---|---|
| Workers AI (now) | `AI_PROVIDER=workers-ai`, `AI_MODEL=@cf/google/gemma-4-26b-a4b-it` | none |
| Claude | `AI_PROVIDER=anthropic`, `ANTHROPIC_MODEL` | `ANTHROPIC_API_KEY`. Set a spend limit in the Claude Console first |
| Gemini. Never tried with the real service | `AI_PROVIDER=gemini`, `AI_MODEL` | `GEMINI_API_KEY`. The live site does not send Gemini what a visitor typed, so typed closures stay "unavailable" |
| No model | `AI_PROVIDER=none` | none |
| A second model when the first does not answer | `AI_FALLBACK_PROVIDER`, `AI_FALLBACK_MODEL` | as above |

`AUDIT_DAILY_CAP` is the number of live audits a day for the whole site (500). One network gets at most 40% of it, one browser 12%, and the last 20% are kept for browsers that have used fewer than 5. `/admin` shows how many are left.

Try it: as OFF-014, close a case with a remark of your own. The card should show a verdict without "served from cache".

### The robot check on `/call`

1. In the Cloudflare dashboard open **Turnstile**, **Add widget**, host name `glasswall.ugesh-official13.workers.dev`, mode "Managed".
2. Put the site key (public) into `wrangler.jsonc` as `"TURNSTILE_SITE_KEY": "..."` and run `pnpm run deploy`.
3. `pnpm exec wrangler secret put TURNSTILE_SECRET --name glasswall` and paste the secret key.

It is on as soon as both exist. Until then only the rate limits protect the page.

### E-mail to the team

`TEST_MAIL_TO` is the team's own mailbox. While `DEMO_MODE` is `true`, no other address can get mail. The repo will be public, so set the address with `pnpm exec wrangler secret put TEST_MAIL_TO --name glasswall` instead of writing it into `wrangler.jsonc`.

The address alone sends nothing. That also needs a domain of our own in Cloudflare Email Service, a binding with the name `EMAIL` and a sender address in `MAIL_FROM`. We have no domain, so nobody has tried this. Until then an approved e-mail ends as "Approved, not sent" and shows the reason.

### Hindi on the helpline

The page says "Hindi sentences are not yet reviewed by a native speaker". When somebody has read all sentences in `docs/hindi-review.md` and the corrections are in the code, set `"VOICE_HI_REVIEWED": "true"` in `wrangler.jsonc` and run `pnpm run deploy`. Not before.

### A nightly reset

`"DEMO_DAILY_RESET": "true"` puts the demo back to its 1,500 cases every night at 02:00 IST. It is off, because it would also delete what a judge filed the evening before.

## D. Deploy to Cloudflare

First time only:

```bash
pnpm exec wrangler login
pnpm exec wrangler hyperdrive create glasswall-db --caching-disabled --connection-string="<DATABASE_URL, with port 5432>"
# put the id it prints, your Supabase URL, publishable key and site address into wrangler.jsonc
pnpm run deploy
pnpm exec wrangler secret put DEMO_PASSWORD --name glasswall    # the value from .env.local
pnpm exec wrangler secret put CRON_SECRET --name glasswall      # the value from .env.local
```

After that, `pnpm run deploy` is enough. It builds, checks that no secret value is in the output, and uploads. It must be `pnpm run deploy`: `pnpm deploy` is a different command of pnpm.

Go back to an earlier version: `pnpm exec wrangler rollback <version id> --name glasswall -m "<reason>" -y`. `pnpm exec wrangler deployments list --name glasswall` shows the ids, and `docs/FINAL_CHECK.md` names the ones we checked. Migrations are not undone, so a migration must always fit the version before it.

## Check a deployment

```bash
BASE_URL=https://glasswall.ugesh-official13.workers.dev pnpm exec playwright test
```

This opens every page, then plays the whole demo with five persons. It files a real demo case and moves the clock, so do not run it during a presentation. Afterwards press "Reset the demo" as Admin.

On an unsteady connection, let GitHub run it: open the repository, choose **Actions**, **live demo**, **Run workflow**. That job checks every page and plays the whole demo three times.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev`, `pnpm build`, `pnpm run deploy` | Local server, production build, upload to Cloudflare |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | Checks. Tests need no network |
| `pnpm test:e2e` | Browser tests against http://localhost:5173, or `BASE_URL` |
| `pnpm db:push` | Applies new migrations |
| `pnpm synth` | Makes `data/synth/*.json` again from seed 42 |
| `pnpm seed` | Loads persons, cases and saved audits, and sets the clock to real time |
| `pnpm directory` | Loads wards, offices and helplines from `data/directory/` |
| `pnpm real-data` | Downloads the public complaint data, counts it and loads the totals. The raw file is not saved (`docs/DATA.md`) |
| `pnpm audits:model --split dev --n 150` | Asks a Workers AI model about sample closures. Uses the free daily quota. `--split test` works once per model and prompt |
| `pnpm eval --split dev` or `--split test` | Scores the saved answers. `--store` puts the result on `/metrics`, `--model` picks the model |
| `pnpm hindi` | Writes all Hindi sentences of the helpline with their English meaning into `docs/hindi-review.md` |
| `pnpm purge:demo --days 30` | Deletes visitor cases older than 30 days |
| `pnpm gitleaks` | Secret scan of the repo and its history |

## Good to know

- The demo clock is shared by everybody. If times look odd, an admin moved it. "Real time" on `/admin` puts it back.
- `/api/health` says in one line whether the database answers, when the deadline check last ran, and whether somebody should look.

### The limits of the free plans

Read on the official pages on 31 Dec 2026. The last column is our own account on 29 and 30 Dec.

| Limit | Free | What we use | What happens beyond it |
|---|---|---|---|
| Requests to the Worker ([limits](https://developers.cloudflare.com/workers/platform/limits/)) | 100,000 a day | 5,381 and 3,249 a day, mostly our own tests | Error 1027 until 05:30 IST |
| **CPU time per request** ([limits](https://developers.cloudflare.com/workers/platform/limits/)) | **10 ms** | **Half of the requests need under 8.5 ms, a quarter more than 18 to 22 ms, the slowest 1% 110 to 124 ms** | Error 1102. We have seen none in 8,630 requests, so the limit was not enforced on us. Nobody promises that it stays so |
| Workers AI ([pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)) | 10,000 neurons a day | 13.8 per audit. The site stops at 500 audits | "Audit unavailable", nothing is approved |
| Database queries through Hyperdrive ([pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/)) | 100,000 a day | 16,379 and 12,078 a day | Further queries fail |
| Supabase database ([pricing](https://supabase.com/pricing)) | 500 MB, 5 GB of traffic a month | 44 MB | Read-only |
| Supabase pause ([rule](https://supabase.com/docs/guides/platform/free-project-pausing)) | After a week with little use | The timer asks the database every 30 minutes | A person has to start it again in the dashboard |
| Turnstile ([plans](https://developers.cloudflare.com/turnstile/plans/)) | 20 widgets, no limit on checks | Off | |

**Our advice for the judging days: the Workers paid plan, 5 dollars a month.** It raises the CPU limit to 30 seconds and removes the daily limit on requests. It is the one free limit that we already exceed. Nothing was bought. The team lead decides.

**Would many judges break it?** Our busiest day used 5% of the free requests and 16% of the free database queries. The audits would run out first. We never tested heavy load.
