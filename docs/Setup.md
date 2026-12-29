# File 9 of 15: docs/Setup.md

*(Run the project locally and deploy it. Rewritten on 29 Dec for the build as it is: Cloudflare instead of Vercel, two database roles instead of the service-role key.)*

## Prerequisites

Node.js 22 or newer, pnpm 9, Git, and a free Supabase account. For deploying: a Cloudflare account. Optional: an Anthropic API key, and [gitleaks](https://github.com/gitleaks/gitleaks) for the secret scan.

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
5. Load the database and start:

```bash
pnpm db:push    # applies supabase/migrations/*.sql in order, each file once
pnpm seed       # demo persons, departments, 1,500 synthetic cases, saved audits
pnpm eval --split test   # optional: fills /metrics
pnpm dev        # http://localhost:5173
```

`.env.example` explains every setting. If one is missing, the server stops and names it.

## C. Turn on live audits (2 minutes)

Without a key, the fixed checks and the saved audits work. Any other remark shows "Audit unavailable" and is not approved.

1. Create a key in the Claude Console and set a spend limit there.
2. Local: put it in `.env.local` as `ANTHROPIC_API_KEY`.
3. Live: `pnpm exec wrangler secret put ANTHROPIC_API_KEY --name glasswall` and paste it when asked. It works at once, without a new deployment.
4. Test it: as OFF-014, close a case with a remark of your own. The card should show a verdict without "served from cache".

Never put the key in a chat, a document or the repo.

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

Go back to the last version: `pnpm exec wrangler rollback --name glasswall`.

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
| `pnpm eval --split dev` or `--split test` | Runs the evaluation and stores it for `/metrics` |
| `pnpm purge:demo --days 30` | Deletes visitor cases older than 30 days |
| `pnpm gitleaks` | Secret scan of the repo and its history |

## Good to know

- Supabase free projects can pause after a week without use. Open the site the day before and in the morning of 31 Dec.
- Cloudflare's free plan promises 10 ms of CPU time per request, and these pages use more (typically 15 to 80 ms). In our tests no request was cut off, but only the paid plan (5 dollars a month) guarantees it. Consider it for the judging days.
- The demo clock is shared by everybody. If times look odd, an admin moved it. "Real time" on `/admin` puts it back.
