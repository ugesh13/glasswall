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
5. Load the database and start:

```bash
pnpm db:push    # applies supabase/migrations/*.sql in order, each file once
pnpm directory  # wards, corporations, offices and helplines
pnpm seed       # demo persons, departments, 1,500 synthetic cases, saved audits
pnpm real-data  # totals of the public data for the "Bengaluru reality check"
pnpm eval --split test   # optional: fills /metrics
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

Try it: as OFF-014, close a case with a remark of your own. The card should show a verdict without "served from cache".

### The robot check on `/call`

1. In the Cloudflare dashboard open **Turnstile**, **Add widget**, host name `glasswall.ugesh-official13.workers.dev`, mode "Managed".
2. Put the site key (public) into `wrangler.jsonc` as `"TURNSTILE_SITE_KEY": "..."` and run `pnpm run deploy`.
3. `pnpm exec wrangler secret put TURNSTILE_SECRET --name glasswall` and paste the secret key.

It is on as soon as both exist. Until then only the rate limits protect the page.

### E-mail to the team

`TEST_MAIL_TO` is the team's own mailbox. While `DEMO_MODE` is `true`, no other address can get mail. The repo will be public, so set the address with `pnpm exec wrangler secret put TEST_MAIL_TO --name glasswall` instead of writing it into `wrangler.jsonc`.

The address alone sends nothing. That also needs a domain of our own in Cloudflare Email Service, a binding with the name `EMAIL` and a sender address in `MAIL_FROM`. We have no domain, so nobody has tried this. Until then an approved e-mail ends as "Approved, not sent" and shows the reason.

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
| `pnpm directory` | Loads wards, offices and helplines from `data/directory/` |
| `pnpm real-data` | Downloads the public complaint data, counts it and loads the totals. The raw file is not saved (`docs/DATA.md`) |
| `pnpm audits:model --split dev --n 150` | Asks a Workers AI model about sample closures. Uses the free daily quota. `--split test` works once per model and prompt |
| `pnpm eval --split dev` or `--split test` | Scores the saved answers. `--store` puts the result on `/metrics`, `--model` picks the model |
| `pnpm purge:demo --days 30` | Deletes visitor cases older than 30 days |
| `pnpm gitleaks` | Secret scan of the repo and its history |

## Good to know

- Supabase free projects can pause after a week without use. Open the site the day before and in the morning of 31 Dec.
- Cloudflare's free plan promises 10 ms of CPU time per request, and these pages use more (typically 15 to 80 ms). In our tests no request was cut off, but only the paid plan (5 dollars a month) guarantees it. Consider it for the judging days.
- The demo clock is shared by everybody. If times look odd, an admin moved it. "Real time" on `/admin` puts it back.
