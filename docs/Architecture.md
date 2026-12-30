# File 2 of 15: docs/Architecture.md (this is your TRD)

> **As built (29 to 31 Dec).** This plan was followed with these changes, explained in `docs/DECISIONS.md`: hosting is **Cloudflare Workers** with **vinext** instead of Vercel, the database is reached through **Hyperdrive** with the roles `glasswall_app` and `glasswall_ops` instead of the service-role key, the 3D wall uses plain **three.js**, and icons and components are our own. Since 30 Dec closures are judged by an open model on **Cloudflare Workers AI** instead of the Anthropic API (`src/lib/ai/`), and new parts were added: the helpline (`src/lib/voice/`, `docs/Phone.md`), wards and offices (`src/lib/directory/`), e-mail drafts, and counts from real public data. The current diagram and folder list are in `README.md`, the current settings in `.env.example`.

*(Technical Requirements Document: stack, tools, APIs, folder structure, and the reasoning. Your document #2.)*

## 1. Stack decisions (fixed; do not change without asking)

| Layer | Choice | Why this and not something else |
|---|---|---|
| Frontend + backend | **Next.js (App Router) + TypeScript** | One repo, one deploy, server actions and route handlers, Raghvendra can work in the same codebase |
| Styling | **Tailwind CSS** + small custom component set, `lucide-react` icons | Fast, no design-system dependency |
| 3D (optional, P2) | `@react-three/fiber` + `drei`, lazy-loaded | Only for the landing hero. Must degrade to a static image. |
| Database + auth | **Supabase** (Postgres, Auth, Row Level Security) | RLS gives us real authorization at the data layer, which is a security story we can show |
| LLM | **Anthropic API** via `@anthropic-ai/sdk` | The closure auditor. Model ID is an env var. |
| Validation | **zod** for every request body and for LLM output | Strict JSON contract, fails closed |
| Hosting | **Vercel** (+ Supabase cloud) | One-click deploy from GitHub |
| Tests | **Vitest** (unit), **Playwright** (E2E), `@axe-core/playwright` (a11y) | |
| Package manager | **pnpm** | |
| Lint/format | ESLint + Prettier + `tsc --noEmit` | |
| Secret scan | **gitleaks** (pre-push) | |

**Boring-tech rule:** no queues, no Redis, no microservices, no extra databases. Everything runs in Postgres plus Next.js route handlers. If a feature seems to need infrastructure, simplify the feature.

**[NEEDS VERIFICATION] on setup day:** current Next.js and Supabase client versions, Vercel function time limits (**the closure route needs at least 30 seconds: set `maxDuration`**) and cron limits on the free plan, and Supabase free-project pausing after inactivity. Open each vendor's pricing/limits page once; do not rely on this document.

## 2. System diagram (text)

```
Browser (citizen / officer / admin / public)
   |  HTTPS
Next.js on Vercel
   |-- Server Components + route handlers (/api/*)
   |      |-- Supabase (anon key + user JWT)  -> RLS-protected reads/writes
   |      |-- Supabase (service role, server-only) -> auditor writes, sweep, eval ingest
   |      '-- Anthropic API (server-only) -> closure auditor
   |-- /api/cron/sweep (Bearer CRON_SECRET) -> escalation engine
   '-- Public pages read ONLY from public SQL views (anon role)
Local scripts (not deployed): pnpm seed, pnpm synth, pnpm eval
   -> use service role, write eval_runs, closure_audits (cached)
```

## 3. Key technical decisions

1. **Time is injected, never read directly.** All SLA and escalation logic takes a `now` argument. `lib/clock.ts` returns `real_now + app_settings.clock_offset_seconds`. This enables the demo "time machine" and makes the logic unit-testable. **No other file may call `Date.now()` or `new Date()` for business logic.** (Lint rule or grep check in CI.)
2. **State machine as one pure module** (`lib/state-machine.ts`): `canTransition(from, to, actorRole, context)`. API routes call it. A Postgres trigger also blocks `resolved_confirmed` unless the citizen confirmed the **latest** closure. Defense in depth.
3. **Escalation engine is a pure function** (`lib/escalation.ts`): `computeEscalations(cases, rules, now) -> EscalationAction[]`. The sweep applies the actions idempotently (unique index on `(complaint_id, level, reason, cycle)`).
4. **Auditor** (`lib/auditor/`): builds the prompt from `docs/AUDITOR.md`, calls Claude with **structured outputs** (`client.messages.parse` + `zodOutputFormat`), checks `stop_reason`, applies our own consistency rules, retries once on a bad result, then fails closed (`verdict: "unavailable"`, closure goes to human-visible state, never auto-approved). Results are cached by hash of (prompt version, complaint text, closure text, evidence fields) so evals and demos are repeatable and cheap.
5. **Public data path:** public pages never query base tables. They query SQL views that expose only safe columns, granted to `anon`. Base tables have no `anon` grants.
6. **Eval runs offline** (`pnpm eval`), writes one row to `eval_runs`, and `/metrics` only reads that. No LLM call happens when someone opens the metrics page.
7. **Demo-safe fallbacks:** `DEMO_FALLBACK_AUDITS=true` makes the auditor serve cached audits if the API fails or the key is missing, and the UI labels the verdict "served from cache." We never hide this.

## 4. Folder structure

```
glasswall/
  CLAUDE.md                 # == docs/Agents.md (agent rules)
  README.md
  .env.example
  supabase/
    migrations/             # numbered SQL, the only way the DB changes
    seed/                   # personas.sql, departments.sql, policies.sql
  data/
    synth/                  # generated JSON (committed): cases-dev.json, cases-test.json
    remarks/                # Claude-generated remark variants (committed)
  scripts/
    synth.ts                # generate synthetic cases + labels (seeded RNG)
    seed.ts                 # load synthetic cases into Supabase
    eval.ts                 # run auditor + escalation + integrity eval, write eval_runs
  src/
    app/
      (public)/             # /, /scoreboard, /scoreboard/[dept], /case/[ref], /patterns, /metrics, /how-it-works, /privacy, /terms, /grievance, /accessibility, /data-disclosure
      (auth)/login/
      citizen/              # list, new, [id]
      officer/              # queue, [id]
      admin/                # clock, sweep, integrity, reset
      api/                  # route handlers (see docs/API.md)
    components/             # ui/, complaint/, scoreboard/, charts/
    lib/
      clock.ts  state-machine.ts  escalation.ts  sla.ts
      auditor/ (prompt.ts, schema.ts, run.ts, cache.ts)
      integrity/ (duplicates.ts, burst.ts, selfconfirm.ts, template.ts)
      scrub.ts              # PII scrubber for public text
      supabase/ (server.ts, admin.ts, browser.ts)
      auth/ (roles.ts, guards.ts)
      validation/ (schemas.ts)
    middleware.ts           # route-level role gating + security headers
  tests/
    unit/  integration/  e2e/
  docs/                     # all the .md files in this kit
```

## 5. External APIs and tools

| Service | Used for | Key location | Failure behaviour |
|---|---|---|---|
| Anthropic Messages API | Closure auditor, offline remark generation, optional demo narration text | `ANTHROPIC_API_KEY` (server only) | Cache fallback, labeled |
| Supabase | DB, Auth, RLS | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only) | App shows maintenance banner; public pages cached for 60s |
| Vercel | Hosting, preview deploys, cron | project settings | Roll back from dashboard |
| GitHub | Repo + CI | | |
| Resend/email, SMS, maps, payments | **Not used** | | |

## 6. Non-functional requirements

- **Performance:** scoreboard first load under 3 seconds on a laptop connection; auditor call usually under 15 seconds, hard limit 25; scoreboard queries use indexed aggregate views.
- **Reliability for demo day:** the whole loop must work with `DEMO_FALLBACK_AUDITS=true` and no network to Anthropic.
- **Security:** see `docs/SECURITY.md`. Minimum: RLS on all tables, no secrets client-side, security headers, rate limits, strict input validation.
- **Accessibility:** WCAG 2.1 AA targets: contrast, keyboard navigation, labels, focus order, reduced motion. Axe check in CI.
- **Observability (lightweight):** structured `console.log` JSON with request id, route, status, duration; `audit_runs` table stores latency and token counts. No external APM.
- **Cost guardrails:** auditor `max_tokens` 4000 at low effort (the cap includes the model's thinking, so a small cap cuts the answer off); per-user and global rate limits; `AUDIT_DAILY_CAP` env (default 300 live calls) after which cached/fallback is used.

## 7. Environment variables

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server only
ANTHROPIC_API_KEY=                # server only
ANTHROPIC_MODEL=claude-sonnet-5-6 # confirm with one call
AUDIT_PROMPT_VERSION=v1
AUDIT_DAILY_CAP=300
DEMO_MODE=true
DEMO_FALLBACK_AUDITS=true
DEMO_PASSWORD=                    # server only; demo persona login
CRON_SECRET=                      # server only
NEXT_PUBLIC_SITE_URL=
```

## 8. Decisions we are **not** making (and why)

- No real-time subscriptions: polling on the detail page is enough.
- No server-side job queue: auditor runs inline in the closure request (kept under the function time limit); the sweep runs by cron and by an admin button.
- No ORM: typed Supabase client plus SQL migrations; fewer moving parts.
- No separate ML model for the auditor: one prompt with forced JSON, plus cheap deterministic pre-checks (empty remark, length, exact duplicates) that run before the model call.

