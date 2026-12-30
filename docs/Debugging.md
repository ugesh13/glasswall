# File 15 of 15: docs/Debugging.md

## Procedure

1. Reproduce with the smallest case. 2. Read the actual error and the request id. 3. Check env vars first (most hackathon outages are env). 4. Bisect with git. 5. Write the failing test, then fix. 6. If still stuck after 3 attempts, log to `docs/BLOCKERS.md`.

## Symptom runbook

| Symptom | Likely cause | Check / fix |
|---|---|---|
| Public scoreboard empty | Views not granted to `anon`, or no seed | `select * from v_public_scoreboard` as anon; rerun `pnpm seed` |
| 401 on everything after deploy | Wrong Supabase URL or key in `wrangler.jsonc`, or cookies not set | Compare with `.env.local`; check the `Set-Cookie` header |
| Citizen sees 0 complaints | RLS `jwt_role()` returns `none`; `app_metadata` missing from seeded user | Decode the JWT; re-run persona seed |
| Everything is "permission denied" for officers | `department_id` missing in `app_metadata` | Fix seed, sign out and in again (JWT cached) |
| Auditor always `unavailable` | The page says which limit was reached: the day, this network or this browser. Without such a sentence the model did not answer | `/admin` shows how many audits are left. Wait until 05:30 IST, use another network, or use the ready-made remarks, whose audits are saved. `pnpm exec wrangler tail glasswall` shows errors of the model |
| Auditor call returns 400 | `temperature`, a forced `tool_choice` or a thinking budget was sent | Remove them; use the code in AUDITOR.md C3 |
| Audit JSON is cut off | `max_tokens` too low; thinking used it up | Use 4000 and `effort: "low"` |
| "append-only" error | Something tries to change or delete the timeline | Only `reset_demo_cases()` may do that |
| Escalations duplicated | Missing unique index or sweep not using `on conflict` | Check the unique index on `(complaint_id, level, reason, cycle)` |
| SLA shows negative or huge | Using `Date.now()` somewhere; clock offset applied twice | grep for `Date.now`; log `now()` |
| Something is odd and you do not know what | Clock moved, timer stopped, cases missing | Open `/api/health` and read `warnings` |
| Time machine seems stuck | `app_settings` has no row with `id = 1` | `pnpm db:push`, then `pnpm seed` |
| "DATABASE_OPS_URL does not point at the project" | A script protects you from writing into a foreign database | Set `DEV_PROJECT_REF` in `.env.local` to your own project |
| Build fails | Server-only import in a client component | Read the build log; mark client boundaries |
| Error 1102 or "exceeded resource limits" | The free plan of Cloudflare enforces its CPU limit | Paid plan (`docs/Setup.md`, "Good to know") |
| The helpline does not hear anything | Permission, microphone, network or browser | Open `/call/check` on the same device. It says which one |
| Eval numbers differ each run | Cache disabled (the model itself is not deterministic), dataset reshuffled | Fix seed; use cache; log dataset hash |
| Playwright flaky | Not waiting for network idle after audit | Wait on the verdict element, not timers |
| `pnpm eval` very slow or expensive | No concurrency cap or no cache | Cap 3; confirm cache keys |

## Demo-day emergency plan

1. **Live link down:** run locally and screen-record; say so in the submission details if the live link is unreliable.
2. **The AI model is down or its free amount is used up:** use the ready-made remarks. Their audits are saved, and the page says "served from cache". The helpline works without a model.
3. **Supabase paused:** restore from the dashboard (takes minutes); do this the day before.
4. **Bad deploy:** `pnpm exec wrangler rollback <version id> --name glasswall -m "<reason>" -y`. The ids of good versions are in `docs/FINAL_CHECK.md`.
5. **Video fails to render:** record in two takes and keep both; upload the video unlisted to a platform whose link you have tested in an incognito window.

