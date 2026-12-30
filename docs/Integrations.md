# File 13 of 15: docs/Integrations.md

## Cloudflare Workers AI (closure auditor, sorting of call answers)

- Binding `AI` in `wrangler.jsonc`, code in `src/lib/ai/workers-ai.ts`. No key. Locally it needs `pnpm exec wrangler login`.
- Model `@cf/google/gemma-4-26b-a4b-it`, no thinking, temperature 0, answer as JSON that has to pass our zod schema.
- Timeout 11 s, one second try, then "unavailable". No other provider steps in (decision 29).
- Free: 10,000 neurons a day, new at 05:30 IST. Measured: 13.8 per audit. `AUDIT_DAILY_CAP` and the reading limit for calls keep some room.
- Logs: time, size, provider and model. Never the text.

## Other providers behind the same code

| Provider | Setting | State |
|---|---|---|
| Anthropic | `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY` | Never called from the live site, because there is no key. This model refuses `temperature` and a forced `tool_choice` with a 400 |
| Gemini | `AI_PROVIDER=gemini`, `GEMINI_API_KEY` | Never called for real. It gets only our synthetic texts, because Google may use texts from its free service |

## The speech functions of the browser

`speechSynthesis` reads the questions aloud, `SpeechRecognition` turns speech into text. Chrome sends the sound to Google. We receive only the text (`docs/Phone.md`).

## Cloudflare Turnstile and Email Service

Both are built and switched off. They need the settings in `docs/Setup.md`, part C. Turnstile was tried with Cloudflare's test keys. E-mail was never sent, because we have no domain.

## Supabase

- Three clients: `browser.ts` (anon key, used sparingly), `server.ts` (SSR client with user cookies), `admin.ts` (service role, `import "server-only"`, used only after an explicit authorization check).
- Admin API (`auth.admin.createUser`) used once in `seed.ts` to create personas with `app_metadata`.
- Types generated with the Supabase CLI into `src/lib/supabase/types.ts`.

## Not integrated (on purpose)

CPGRAMS (no public write API; we imitate its data shape), telephone providers, SMS/WhatsApp gateways, maps, payment, analytics trackers. **No third-party analytics or tracking scripts at all**, which also removes the need for a cookie consent banner beyond a notice (see Compliance.md).

---

