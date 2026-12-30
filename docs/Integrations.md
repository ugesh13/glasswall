# File 13 of 15: docs/Integrations.md

## Cloudflare Workers AI (closure auditor, sorting of call answers)

- Binding `AI` in `wrangler.jsonc`, code in `src/lib/ai/workers-ai.ts`. No key. Locally it needs `pnpm exec wrangler login`.
- Model `@cf/google/gemma-4-26b-a4b-it`, no thinking, temperature 0, answer as JSON that has to pass our zod schema.
- Timeout 11 s, one second try, then "unavailable". `AI_FALLBACK_PROVIDER` and `AI_FALLBACK_MODEL` can name a second model that is then asked once. Whether one is switched on, and why: decision 29.
- Free: 10,000 neurons a day, new at 05:30 IST. Measured: 13.8 per audit on the held-out cases, 12.6 on the development cases. That would allow about 720 audits a day. The site stops at 500 audits a day (`AUDIT_DAILY_CAP`), shared out so that one visitor cannot use them all (`src/lib/services/audit-budget.ts`). The model reads at most 150 answers of calls a day.
- Phone numbers, e-mail addresses and ID numbers are removed before the text leaves the Worker (`src/lib/auditor/input.ts`).
- Logs: time, size, provider and model. Never the text.

## Other providers behind the same code

| Provider | Setting | State |
|---|---|---|
| Anthropic | `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY` | Never called from the live site, because there is no key. This model refuses `temperature` and a forced `tool_choice` with a 400 |
| Gemini | `AI_PROVIDER=gemini`, `GEMINI_API_KEY` | Never called for real. It gets only our synthetic texts, because Google may use texts from its free service |

## The speech functions of the browser

`speechSynthesis` reads the questions aloud, `SpeechRecognition` turns speech into text. Chrome sends the sound to Google. We receive only the text (`docs/Phone.md`). `/call/check` shows what a browser can do.

## Cloudflare Turnstile and Email Service

Both are built and switched off. They need the settings in `docs/Setup.md`, part C. Turnstile was tried with Cloudflare's test keys. E-mail was never sent, because we have no domain.

## Supabase

- **Sign-in only through its client library** (`src/lib/auth/supabase.ts`, publishable key, session in HttpOnly cookies). The browser never talks to Supabase.
- **Data through Postgres:** the site connects through Hyperdrive as the role `glasswall_app`, the scripts as `glasswall_ops` (`src/lib/db/`, `scripts/env.ts`).
- The service-role key is not used anywhere. `scripts/seed.ts` creates the demo persons with SQL as `glasswall_ops`.

## Not integrated (on purpose)

CPGRAMS (no public write API; we imitate its data shape), telephone providers, SMS/WhatsApp gateways, maps, payment, analytics trackers. **No third-party analytics or tracking scripts at all**, which also removes the need for a cookie consent banner beyond a notice (see Compliance.md).

---

