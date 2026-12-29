# File 13 of 15: docs/Integrations.md

## Anthropic API (closure auditor)

- SDK: `@anthropic-ai/sdk`, server only, in `src/lib/auditor/run.ts`.
- Use **structured outputs**: `client.messages.parse()` with `output_config: { format: zodOutputFormat(AuditSchema), effort: "low" }`. Full code in `docs/AUDITOR.md` C3.
- Model `claude-sonnet-5-6`. **Do not send** `temperature`, `top_p`, a `thinking` budget, or a forced `tool_choice`. This model rejects them with a 400.
- `max_tokens: 4000`. Thinking counts towards the cap, so a small cap cuts the JSON off.
- Check `stop_reason` before using the result. Only `end_turn` is usable. `schema_enforcement_failed`, `refusal` and `max_tokens` are failures: retry once, then return `unavailable`.
- Timeout 12 s per attempt with `maxRetries: 0`, one retry of our own, so the request never passes 25 s. Cap concurrency at 3 for evals.
- Results are not perfectly repeatable, because temperature cannot be set. The cache is what makes the demo and the eval repeatable.
- Log: latency, input and output tokens (from `usage`), model, prompt version. Never log full complaint text outside the DB.
- Budget: `AUDIT_DAILY_CAP` live calls per real day, then cache or fallback.
- Price (Anthropic reference dated 10 Dec 2026): $2 per million input tokens and $10 per million output tokens. **Estimate, not measured:** 300 test audits at roughly 2,000 tokens in and 700 out cost about $3 to $4. Set the key's spend limit at about $15.

## Supabase

- Three clients: `browser.ts` (anon key, used sparingly), `server.ts` (SSR client with user cookies), `admin.ts` (service role, `import "server-only"`, used only after an explicit authorization check).
- Admin API (`auth.admin.createUser`) used once in `seed.ts` to create personas with `app_metadata`.
- Types generated with the Supabase CLI into `src/lib/supabase/types.ts`.

## Vercel

- Env vars set per environment. Preview deployments use the same Supabase dev project; label the banner "Preview".
- `vercel.json` cron (optional): `{ "crons": [{ "path": "/api/cron/sweep", "schedule": "0 3 * * *" }] }`. [NEEDS VERIFICATION of plan limits.]
- Security headers in `next.config.ts` (see SECURITY.md).

## Not integrated (on purpose)

CPGRAMS (no public write API; we imitate its data shape), SMS/WhatsApp gateways, email sender, maps, payment, analytics trackers. **No third-party analytics or tracking scripts at all**, which also removes the need for a cookie consent banner beyond a notice (see Compliance.md).

---

