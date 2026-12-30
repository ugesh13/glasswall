# Security status

Result of the checklist in `docs/SECURITY.md` (A1), checked on 29 Dec 2026 against the code and the live site, and again for the new parts on 31 Dec. "Pass" means the control exists and was tried as described. It does not mean that nothing can go wrong.

## A. Checklist

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Secrets | Pass | gitleaks 8.30.1 over all commits: no leaks. One allowed exception, the Supabase publishable key, which every browser receives anyway (`.gitleaks.toml`). `scripts/check-bundle.mjs` looks for every secret value in the build before each upload. Modules that read secrets import `server-only` |
| 2 | Settings | Pass | `src/lib/env.ts` checks all settings with zod and names the bad ones, never their values. `.env.example` lists every setting |
| 3 | Sign-in | Pass | Role comes from `app_metadata` only (`src/lib/auth/claims.ts`, `tests/unit/auth.test.ts`). Session cookies are HttpOnly, Secure and SameSite=Lax (`src/lib/auth/supabase.ts`). Demo sign-in answers 404 when `DEMO_MODE` is not `true` |
| 4 | Other people's data | Pass | `tests/integration/routes.test.ts` tries every protected route with every wrong role, and expects 404 for somebody else's case. A test fails if a new route file is not in that table |
| 5 | Admin | Pass | Middleware and every handler check the role. Clock and reset also need demo mode |
| 6 | Database rules | Pass | `tests/integration/rls.test.ts`: Row Level Security is on for every table, the public cannot read any table, the timeline cannot be changed, nobody can set "proven" by hand, the answer key is unreadable. Section B explains the advisor's findings |
| 7 | Input | Pass | Every body goes through a strict zod schema with length limits. 32 KB at most, and reading stops there (`tests/integration/routes.test.ts`). SQL always uses parameters |
| 8 | Script injection | Pass | No `dangerouslySetInnerHTML`. A complaint with HTML tags was filed and shown as plain text. Public pages use fixed texts and never print what people typed |
| 9 | Other websites | Pass | Changes need a matching `Origin` and JSON. No CORS header is ever sent, so other sites cannot read answers |
| 10 | Rate limits | Pass | Stored in the database, so they hold across all servers. Answer 429 with `Retry-After`. Every route that changes something has one, and a test checks that no route is forgotten |
| 11 | AI safety | Pass, with limits | Case text is sent as data. Every answer is checked twice (schema and consistency) and anything else counts as "unavailable", never as approval (`tests/unit/auditor-run.test.ts`). 0 of 20 instruction attempts were accepted, with Claude and with Gemma. In a call the model has no tools and only fills five fields (`tests/unit/voice.test.ts`). Phone numbers, e-mail addresses and ID numbers are removed before a text goes to the model. A name in free text is not. One visitor cannot use up the audits of a day (`tests/integration/audit-budget.test.ts`) |
| 12 | Headers | Pass | Read from the live site: CSP with a new nonce per request, HSTS, nosniff, DENY, Referrer-Policy, Permissions-Policy. The microphone is allowed on `/call` and `/call/check` only. Styles still allow `unsafe-inline`, because React writes style attributes |
| 13 | Errors | Pass | Visitors get a code, a plain sentence and a request id |
| 14 | Dependencies | Pass | `pnpm audit`: no known vulnerabilities. Three advisories were fixed with a version override: fflate (moderate, inside an image library we never call) and two in `ws` (high, published on 30 Dec, only in the local development server) |
| 15 | Hidden files | Pass | `/.env`, `/.git/config`, `/package.json` and `/wrangler.jsonc` give 404 on the live site |
| 16 | Passwords | Pass | Supabase stores the hashes. Demo persons share one random 30-byte password that only the server knows. **Change it after the hackathon** |
| 17 | Logs | Pass | Request id, path and error name. No request bodies, no case text, no tokens. A test checks this for the auditor |
| 18 | Uploads | Not applicable | There are none. Evidence is a text reference |
| 19 | Callers without a login | Pass, with limits | A six-digit code per case, calculated on the server and stored nowhere. Wrong number and wrong code give the same answer. 30 tries an hour per network and 40 a day per case (`tests/integration/calls.test.ts`). Turnstile is built but not switched on |
| 20 | E-mail | Pass | In demo mode only the team's own address can receive one, whatever the draft says (`tests/unit/directory.test.ts`). No mail service is connected |
| 21 | Rebuild | Pass | `pnpm db:push && pnpm seed`. Admin "Reset the demo" restores the cases in seconds |

## B. Findings of the Supabase advisor that we keep on purpose

| Finding | Why it stays |
|---|---|
| Seven views run with their owner's rights ("security definer view") | This is the design: the public has no right on any table and can read only these seven views, which contain no names and no free text |
| `app_now`, `public_scoreboard`, `public_department_weekly`, `public_channel_counts` and `public_reality_check` can be called by anyone | They return the demo time and public totals |
| `synthetic_truth` has Row Level Security and no rule | No rule means nobody can read it. It is the answer key of the evaluation |
| Leaked-password check is off | Nobody chooses a password here |
| Sign-up is open in Supabase's own login service (not a finding of the advisor, found on 31 Dec) | Our site has no sign-up. An account made there sees no case and no person, only the lists of departments, wards and categories (tried on 31 Dec), and our site treats it as signed out. **It should still be closed.** That is one switch in the Supabase dashboard, see `submission/HUMAN_CHECKLIST.md` |
| Several read rules on one table | One per role, easier to review. The website uses its own role with one rule |

## C. Five risks that remain

1. **Anyone can use the demo persons.** A visitor can press "Reset the demo" or move the clock while somebody else is watching. This is wanted for judging, not for real use.
2. **No real identity.** One person can play several citizens. The detectors find simple patterns; somebody with many browsers and patience can avoid them.
3. **The auditor can be fooled.** Twenty attempts on our own texts are a small test. That is why it only advises and the citizen decides.
4. **The website's database role can read all cases.** Reads for a page step down to the signed-in user, but a mistake in the service code would not always be caught by the database.
5. **One database for development and the live site.** A mistake in a local script would be visible live.

## D. Not verified

- Answers of the Anthropic API and of Gemini from the deployed site, because no key is set.
- Turnstile with real keys (with Cloudflare's test keys it works, also after a failed start), and the sending of e-mails.
- `/call` with a robot that owns many networks. The limits are per network, and only 500 calls a day are allowed for the whole site, so such a robot could use them up.
- Behaviour under heavy load. The highest tested load was six requests at once.
- Backups and recovery on the side of Supabase and Cloudflare.
- An outside penetration test.
