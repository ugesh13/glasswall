# Architecture

*(Rewritten on 31 Dec 2026 for the system as it runs. The plan from before the build named Vercel, the service-role key and the Anthropic API. It is in the git history, tag `verified-2026-12-31`. Why things changed: `docs/DECISIONS.md`.)*

## 1. The whole system

```
Browser: citizen, officer, supervisor, admin, public
   |  HTTPS
Cloudflare Worker "glasswall"            one program, no own server, runs next to the database (Mumbai)
   |-- middleware.ts                     security headers, session, which role may open which area
   |-- pages (src/app)                   server-rendered React, Next.js App Router run by vinext
   |-- API (src/app/api)                 every route goes through one wrapper, src/lib/api/handler.ts
   |-- timer, every 30 minutes           deadline check, 7-day rule, pattern flags, deletion of old calls
   |        |
   |        |-- Hyperdrive ------------> Postgres (Supabase, Mumbai), role glasswall_app
   |        '-- binding AI ------------> Gemma 4 26B on Cloudflare Workers AI
   '-- static files                      pictures, fonts and scripts, served without the Worker
Supabase Auth                            sign-in of the demo persons, session in HttpOnly cookies
Developer's computer, never deployed     db:push, seed, synth, eval, real-data, role glasswall_ops
```

There is one program and one database. No queue, no Redis, no second service. If a feature seemed to need one of these, we made the feature simpler.

## 2. The parts and why we chose them

| Part | Choice | Why |
|---|---|---|
| Pages and API | Next.js App Router API with TypeScript, run by **vinext** on Vite | One language and one deployment for everything |
| Hosting | **Cloudflare Workers** | Starts in milliseconds, scales by itself, free to try |
| Database | **Postgres** at Supabase, reached through **Hyperdrive** | Transactions and access rules in one place. Hyperdrive keeps connections open, so a Worker does not open one per request |
| Sign-in | Supabase Auth | The role stands in `app_metadata`, which a person cannot change |
| Model | **Gemma 4 26B** on Workers AI | Free daily amount, no key, measured on held-out cases (`docs/AUDITOR.md`) |
| Input and model answers | **zod** | The same strict check for people and for the model |
| 3D | plain three.js, only on the home page | Loaded after the text. Without WebGL the page works the same |
| Tests | Vitest with an in-memory Postgres, Playwright, axe | The database rules are tested against a real Postgres, not against a stand-in |

## 3. Decisions that carry the product

1. **"Proven" cannot be set by an office.** `src/lib/state-machine.ts` allows it only after the citizen's answer, and a trigger in the database refuses it otherwise, whoever asks. Two independent locks.
2. **Time is passed in, never read.** All rules get `now` as an argument. The demo clock is an offset in the database. That makes the "+4 days" button possible, and every rule testable.
3. **The rules are pure functions.** Time limits, escalation, state changes, custody, pattern flags and detectors touch no database (`src/lib/*.ts`). The services in `src/lib/services/` load the data, call the rule and save the result.
4. **One action is one transaction.** A rejection saves the answer, the new holder, the new time limit, the hand-off, the escalation, the e-mail draft and the timeline together, or nothing.
5. **Repeating is harmless.** An escalation exists once per case, level, reason and cycle (unique index). The deadline check can run twice, or twice at once, without a second notice.
6. **The model has no power.** It gets text and returns a fixed form. Every answer is checked by schema and by our own consistency rules. Error, time-out, cut-off or strange answer: "unavailable", never "approved". Personal numbers are removed before the text leaves the Worker (`src/lib/scrub.ts`).
7. **The model is asked outside of a transaction.** Prepare and lock, ask, then save under a new lock. A slow model cannot block the database.
8. **Public pages cannot leak what they cannot read.** They run as the database role `anon`, which has rights on seven views and four functions with totals, and on no table.
9. **The metrics page reads a stored run.** Opening it asks no model and calculates nothing new.

## 4. Two database roles instead of one master key

| Role | Used by | May | May not |
|---|---|---|---|
| `glasswall_app` | the website | Read and write cases through the services. Step down to the signed-in user, or to `anon`, for reading | Delete cases outside the demo reset, change or delete the timeline, read the answer key of the evaluation, change tables |
| `glasswall_ops` | scripts on a developer's computer | Own the tables, load data, store results | It is not on the server. The build is checked for its password |

Supabase's service-role key ignores all access rules. It is not used anywhere.

## 5. What happens to a closure

```
officer sends remark
   -> origin, role, rate limit, size, schema            handler.ts
   -> is this officer the holder? is the state right?   closures.ts, transaction 1, case locked
   -> fixed checks: empty, too short, copied            no model needed
   -> saved answer for exactly this text?               labelled "served from cache"
   -> is there an audit left for today?                 audit-budget.ts: day, network, browser
   -> model, 11 s, one second try                       outside of any transaction
   -> schema and consistency check                      otherwise "unavailable"
   -> save verdict, move the case, write the timeline   transaction 2
genuine            -> the citizen is asked, 7 days
suspect or invalid -> back to the officer, who may override with a written reason
unavailable        -> stays with the officer, nobody is asked, nothing is approved
```

## 6. Folders

| Folder | Content |
|---|---|
| `src/app/` | Pages and API routes. No rules in here |
| `src/lib/*.ts` | The rules as pure functions, settings, clock, text cleaning |
| `src/lib/services/` | One file per task, with the SQL |
| `src/lib/api/` | Wrapper around every route, rate limits, robot check |
| `src/lib/auditor/`, `src/lib/ai/` | Prompt, schema and checks of the audit. One way to ask any model |
| `src/lib/voice/`, `src/components/voice/` | The helpline in the browser |
| `src/lib/directory/`, `data/directory/` | Wards, offices, wording of the e-mails |
| `src/components/` | Forms, tables, timeline, film and wall |
| `worker/index.ts`, `wrangler.jsonc` | Entry of the Worker, timer, bindings, plain settings |
| `supabase/migrations/` | The database. Numbered files, each applied once, never changed afterwards |
| `scripts/` | Data generator, seed, evaluation, checks of the build |
| `tests/` | `unit`, `integration` (database), `e2e` (browser) |

## 7. How far it scales

Measured, not guessed: the live site answers with about 3 to 4 database queries per request on average, the largest page (the case page of an officer) needs 11 locally, and none runs one query per row. Pages took between 0.8 and 1.4 seconds to the first byte from Bengaluru on 31 Dec, more than half of that is the way to a European Cloudflare server (`docs/FINAL_CHECK.md`).

| Limit you meet first | Today | What to do |
|---|---|---|
| Live audits | 500 a day by our own setting, because the free amount is one number for everybody | Paid Workers AI. Measured use: 13.8 neurons per audit. The list price is 11 dollars for a million neurons, so 1,000 audits cost about 15 cents |
| CPU per request | The free plan promises 10 ms. Our slowest 1% need more than 100 ms. No request was refused so far | Workers paid plan, 5 dollars a month |
| Database queries | 100,000 a day on Hyperdrive's free plan | Paid plan, then cache the scoreboard for a minute |
| Scoreboard | Counts all cases on every visit. Fine for 1,500 | A summary table, refreshed by the timer |
| Deadline check | Looks at all open cases in one run | An index on the next deadline and runs in portions |
| One city | One set of departments and wards | A tenant column in the access rules, or one database per city |

**Not tested:** heavy load. The highest load we tried was six requests at once. What we say about more is a plan.

## 8. Settings

`.env.example` explains every setting, `docs/Setup.md` says where each one goes. Plain ones stand in `wrangler.jsonc`, secrets are set with `wrangler secret put`. `src/lib/env.ts` checks them at the start and names a missing one, never its value.

## 9. What we left out on purpose

- **Live updates without reloading.** The case page asks again when somebody acts. More is not needed here.
- **A queue for audits.** The officer waits 2 to 4 seconds and sees the answer.
- **An ORM.** SQL by hand, always with parameters. Every query is in `src/lib/services/`.
- **A model trained by us.** One prompt with a fixed form, and simple checks before it.
- **A cache for public pages.** The scoreboard has to change at once after a "no".
