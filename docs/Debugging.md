# File 15 of 15: docs/Debugging.md

## Procedure

1. Reproduce with the smallest case. 2. Read the actual error and the request id. 3. Check env vars first (most hackathon outages are env). 4. Bisect with git. 5. Write the failing test, then fix. 6. If still stuck after 3 attempts, log to `docs/BLOCKERS.md`.

## Symptom runbook

| Symptom | Likely cause | Check / fix |
|---|---|---|
| Public scoreboard empty | Views not granted to `anon`, or no seed | `select * from v_public_scoreboard` as anon; rerun `pnpm seed` |
| 401 on everything after deploy | Wrong Supabase URL/key in Vercel, or cookies not set (domain/secure) | Compare env names; check the `Set-Cookie` header |
| Citizen sees 0 complaints | RLS `jwt_role()` returns `none`; `app_metadata` missing from seeded user | Decode the JWT; re-run persona seed |
| Everything is "permission denied" for officers | `department_id` missing in `app_metadata` | Fix seed, sign out and in again (JWT cached) |
| Auditor always `unavailable` | The free daily amount of Workers AI is used up, or `AUDIT_DAILY_CAP` is reached | Wait until 05:30 IST, or use the ready-made remarks, whose audits are saved. `pnpm exec wrangler tail glasswall` shows the reason |
| Auditor call returns 400 | `temperature`, a forced `tool_choice` or a thinking budget was sent | Remove them; use the code in AUDITOR.md C3 |
| Audit JSON is cut off | `max_tokens` too low; thinking used it up | Use 4000 and `effort: "low"` |
| Demo reset fails with "append-only" | Code used DELETE | Call `reset_demo_cases()` |
| Escalations duplicated | Missing unique index or sweep not using `on conflict` | Check the unique index on `(complaint_id, level, reason, cycle)` |
| SLA shows negative or huge | Using `Date.now()` somewhere; clock offset applied twice | grep for `Date.now`; log `now()` |
| Time machine seems stuck | `app_settings` row missing or RLS blocking | Use service role path only; check row `id=1` |
| Build fails on Vercel only | Server-only import in a client component; env missing at build | Read the build log; mark client boundaries |
| Eval numbers differ each run | Cache disabled (the model itself is not deterministic), dataset reshuffled | Fix seed; use cache; log dataset hash |
| Playwright flaky | Not waiting for network idle after audit | Wait on the verdict element, not timers |
| `pnpm eval` very slow or expensive | No concurrency cap or no cache | Cap 3; confirm cache keys |

## Demo-day emergency plan

1. **Live link down:** run locally and screen-record; say so in the submission details if the live link is unreliable.
2. **The AI model is down or its free amount is used up:** use the ready-made remarks. Their audits are saved, and the page says "served from cache". The helpline works without a model.
3. **Supabase paused:** restore from the dashboard (takes minutes); do this the day before.
4. **Bad deploy:** `pnpm exec wrangler rollback --name glasswall`.
5. **Video fails to render:** record in two takes and keep both; upload the video unlisted to a platform whose link you have tested in an incognito window.

