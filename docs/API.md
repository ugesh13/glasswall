# File 5 of 15: docs/API.md

*(All endpoints, request/response shapes, auth, errors.)*

## Conventions

- Base path `/api`. JSON in and out. All bodies validated with zod; unknown fields rejected. A body may have 32 KB, larger ones are refused with 400 before they are read to the end.
- Error shape (always): `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "title": "Too short" }, "requestId": "..." } }`
- Status codes: 200/201 success, 400 malformed, 401 not signed in, 403 role not allowed, 404 not found or not yours, 409 invalid state transition, 422 validation, 429 rate limited, 500 never leaks internals.
- Rate limits (per network and per person; the counters are rows in the database, `take_token()` in migration 0013, so all servers share them). A route's own limit counts every request before its body is read. "Filed complaints" counts inside the filing itself, so a refused filing gives its token back: `POST /api/complaints` 5 filed complaints per hour per citizen (a duplicate warning or a form error does not count) and 30 requests per hour; admin actions 60 per hour; `POST .../closure` 20 per hour per officer; `POST .../verify` 10 per hour; public GETs 60 per minute per IP; `demoLogin` 10 per minute per IP. An IPv6 address counts with its first half (/64), because one connection owns all of those.

## Citizen endpoints

| Method + path | Body | Success | Notes |
|---|---|---|---|
| `POST /api/complaints` | `{departmentId, categoryId, title, description, zone, locality?, priority, urgentReason?, fileAnyway?, join?, consent:{privacy:true, terms:true}}` | 201 `{id, refNo}`, or 200 `{joined:true, refNo, people}` | Writes `consent_log`, snapshots SLA hours, runs the duplicate checks, logs `filed`. Urgent requires `urgentReason`. `locality` is matched to a ward; if several fit, 422 with their names. 409 `POSSIBLE_DUPLICATE` names an own similar case, 409 `SAME_PROBLEM` gives only the number of somebody else's. `join:true` adds the person to that case, which the server looks up again |
| `GET /api/complaints/mine` | query `status?`, `cursor?` | `{items, nextCursor}` | Paginated, 20 per page |
| `GET /api/complaints/:id` | none | complaint + events + latest closure + audit + SLA state | Owner or staff of dept or admin |
| `POST /api/complaints/:id/info-response` | `{text}` | 200 | Only while `pending_citizen_info`. Resumes SLA |
| `POST /api/complaints/:id/verify` | `{decision:"confirm"|"reject", reasonCode?, comment?}` | 200 `{status}` | Only filing citizen, only in `awaiting_citizen_verification`, window not expired. Reject triggers escalation per PRD section 6 |
| `POST /api/complaints/:id/reopen` | `{reasonCode, comment?}` | 200 | Only from `resolved_confirmed`, once, within 14 simulated days |
| `GET /api/me/export` (P2) | none | JSON download | Data access request for the persona |
| `DELETE /api/me` (P2) | `{confirm:"DELETE"}` | 204 | Anonymises the persona's complaints, deletes profile |

## Officer / supervisor endpoints

| Method + path | Body | Success | Notes |
|---|---|---|---|
| `GET /api/officer/queue` | `tab=mine|unassigned|escalations`, `cursor?` | `{items, nextCursor}` | Includes SLA percent and state |
| `POST /api/complaints/:id/assign` | `{officerId?}` | 200 | Officer: self only. Supervisor: any officer in dept |
| `POST /api/complaints/:id/handoff` | `{toOfficerId, reason}` | 200 | Reason at least 10 chars; same department; SLA not reset |
| `POST /api/complaints/:id/info-request` | `{question}` | 200 | Sets `pending_citizen_info`, pauses SLA |
| `POST /api/complaints/:id/closure` | `{remark, evidenceType, evidenceNote?}` | 200 `{status, audit:{verdict, score, reasonCodes, rationale, fromCache}}` | Runs the audit in the request: 11 s, one second try. Genuine -> `awaiting_citizen_verification`; suspect/invalid -> `closure_returned`; unavailable -> stays `closure_submitted`, the officer can send it again. Live audits: 500 a day for the site, of these at most 40% for one network and 12% for one browser, and the last 100 only for browsers with fewer than 5. Beyond that the answer is `unavailable` with the reason, not an error. Fixed checks and saved audits do not count |
| `POST /api/complaints/:id/closure/override` | `{justification}` | 200 | Only after suspect/invalid; min 30 chars; logs `audit_overrides`; creates L1 notice escalation |
| `POST /api/complaints/:id/acknowledge` | none | 200 | Supervisor acknowledges an escalation |
| `POST /api/drafts/:id/send` | none | 200 `{status:"sent"|"blocked", reason}` | Supervisor of that department, or admin. Approves one ready e-mail. **On the live site the answer is always `blocked`** ("Approved, not sent"), because no mail service is connected. With one, only `TEST_MAIL_TO` could receive it in demo mode. 409 if it was approved before |

## Public endpoints (no auth; read from public views only)

| Method + path | Returns |
|---|---|
| `GET /api/public/scoreboard?from&to` | rows from `v_public_scoreboard` + computed percentages |
| `GET /api/public/scoreboard/:deptCode` | department detail, weekly trend |
| `GET /api/public/cases/:ref` | `{case, custody[], timeline[]}` from the three public case views. 404 if unknown. `ref` is URL-encoded because it contains slashes |
| `GET /api/public/patterns` | rows from `v_public_patterns` |
| `GET /api/public/complaints?dept&status&cursor` | scrubbed rows from `v_public_complaints` |
| `GET /api/public/metrics` | the latest stored test-split eval run |

## Calls to the helpline (no login, `docs/Phone.md`)

| Method + path | Body | Notes |
|---|---|---|
| `POST /api/calls` | `{lang: "en"\|"hi", token?}` | 201. Starts a call. `token` is the answer of Turnstile, needed when that check is on (403 without) |
| `POST /api/calls/:id/turns` | `{turn, text}` | One answer of the caller. Returns `{id, turn, step, status, say[], choices[], result}`. The same `turn` twice gives the same answer and does nothing twice. 409 if the call has moved on, 404 after 30 minutes |

`result` holds the case number and the public path. The secret code is in it once, right after filing.

## Admin endpoints (`DEMO_MODE` required for clock and reset)

| Method + path | Body | Notes |
|---|---|---|
| `POST /api/admin/clock/advance` | `{days: 1|4|15}` or `{reset:true}` | Updates `app_settings.clock_offset_seconds`, then runs the sweep in the same request |
| `POST /api/admin/sweep` | none | Runs escalation engine + verification-window expiry + pattern flag recompute + integrity detectors. Returns counts |
| `GET /api/admin/integrity` | `status?` | Open flags |
| `POST /api/admin/integrity/:id` | `{status:"dismissed"|"confirmed"}` | |
| `POST /api/admin/calls` | `{lang}` | Starts a simulated call. The answers go to `/api/calls/:id/turns` like any others |
| `POST /api/admin/reset` | `{confirm:"RESET"}` | Calls the SQL function `reload_demo_cases()`, which empties the cases with `reset_demo_cases()` and reloads the seed. Pages stay readable meanwhile (migration 0012). A plain DELETE outside that function fails because the timeline is append-only. Waits for actions of visitors that are running at that moment (migration 0018). Refuses if `DEMO_MODE` is false |

## System

| Method + path | Notes |
|---|---|
| `GET/POST /api/cron/sweep` | Called by the Worker's timer every 30 minutes. Requires header `Authorization: Bearer $CRON_SECRET`; same as the admin's sweep, plus the checks of `/api/health`. With `DEMO_DAILY_RESET=true` it also resets the demo at 02:00 IST (off) |
| `GET /api/health` | `{ok, db, lastSweepAt, cases, clockAheadHours, warnings[]}`. A warning means that a person should look: no deadline check for 75 minutes, fewer than 100 cases, or a demo clock more than 3 days ahead. Nothing repairs itself. 503 if the database does not answer |

## Response example: closure with audit

```json
{
  "status": "closure_returned",
  "audit": {
    "verdict": "suspect",
    "score": 28,
    "reasonCodes": ["BOILERPLATE", "NO_EVIDENCE"],
    "rationale": "The remark states action was taken but names no action, location or date, and no evidence is attached.",
    "fromCache": false
  },
  "requestId": "req_8f2c..."
}
```

