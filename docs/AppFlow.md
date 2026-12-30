# Extra (your document #3): docs/AppFlow.md

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`. New since then: `/call`, `/call/check` and the 3D film on the home page.

*(App flow: navigation, journeys, what each button does, which page follows. Your document #3.)*

## 1. Sitemap and access

| Route | Who | Purpose |
|---|---|---|
| `/` | Public | Landing: one-sentence thesis, live "proof gap" counter, 3 CTAs |
| `/scoreboard` | Public | Department table: proven vs closed-unproven |
| `/scoreboard/[dept]` | Public | Department detail, trends, flags |
| `/case/[ref]` | Public | Audit trail of one case: who held it, for how long, what they did. No personal data |
| `/patterns` | Public | Pattern flags for departments, pseudonymous officers and zones |
| `/metrics` | Public | Auditor and escalation evaluation, with caveats |
| `/how-it-works` | Public | 5-step explainer of the resolved-state contract |
| `/privacy` `/terms` `/grievance` `/accessibility` `/data-disclosure` | Public | Policy pages |
| `/login` | Public | Six demo persona buttons |
| `/citizen` | Citizen | My complaints |
| `/citizen/new` | Citizen | File a complaint |
| `/citizen/[id]` | Citizen (owner) | Timeline, verify closure |
| `/officer` | Officer, Supervisor | Queue (assigned + unassigned in dept) |
| `/officer/[id]` | Officer, Supervisor | Work the case, hand off, close |
| `/admin` | Admin | Time machine, sweep, integrity panel, reset demo |

Unauthenticated access to `/citizen`, `/officer`, `/admin` redirects to `/login?next=...`. Wrong role gets a 403 page, not a redirect loop.

## 2. The golden path (this is also the demo video path)

```
1  Public / -> reads thesis, sees proof-gap counter           [no login]
2  /login -> "Continue as Citizen: Asha"                      -> /citizen
3  /citizen/new -> fill form -> "Submit complaint"            -> /citizen/[id] (status: Filed, SLA clock running)
4  /login -> "Continue as Officer: OFF-014"                   -> /officer
5  /officer -> click case                                      -> /officer/[id]
6  "Request info" (optional) -> SLA PAUSED chip                -> citizen responds -> RESUMED
7  "Hand off" -> choose officer + reason (required)            -> ownership history updates
8  "Submit closure" with a weak remark ("Action taken. Closed.")
      -> auditor runs (progress text, max 25 s)
      -> verdict SUSPECT with reason codes                     -> status: Closure returned
9  Officer adds specific remark + evidence note -> resubmit    -> verdict GENUINE -> status: Awaiting citizen verification
10 Citizen opens /citizen/[id] -> sees closure + audit summary -> clicks "Not fixed" + reason -> status: Reopened, escalated L1
11 Admin /admin -> "Advance time +4 days"                      -> the 60 h reopen clock breaches; L2 appears by itself
12 /case/[ref] (logged out) -> every holder, hours held, every action, no personal data
   /scoreboard -> numbers moved; proof gap visible; /patterns shows a flag
13 /metrics -> auditor precision/recall from the stored eval run, with caveats
```

## 3. Screen-by-screen behaviour

### /login
- Six buttons: Citizen "Asha", Citizen "Ravi", Officer "OFF-014", Supervisor "SUP-02", Admin, and "Anyone" (no login, opens the scoreboard).
- Click calls a **server action** `demoLogin(persona)`. On success: redirect by role (`citizen`->`/citizen`, `officer|supervisor`->`/officer`, `admin`->`/admin`). On failure: inline error, no stack trace.
- A banner: "Demo personas. All data is synthetic. No real accounts."

### /citizen
- Table: Ref no., title, department, status chip, SLA chip, last update. Empty state: "No complaints yet. File one." Button **File a complaint** -> `/citizen/new`.
- Row click -> `/citizen/[id]`.

### /citizen/new
- Fields: department (select), category (select, depends on department), title (max 120), description (max 1500), zone (select: Zone A-F), priority (Normal default; Urgent requires a one-line justification).
- Checkbox (unchecked by default): "I have read the Privacy Notice and Terms" with links; **Submit** disabled until ticked. Acceptance is stored in `consent_log`.
- Warning text: "Do not enter real names, phone numbers or addresses. This is a demo with synthetic data."
- On submit: POST `/api/complaints` -> on 201, go to `/citizen/[id]`. On 422, field errors inline. On 429, "Too many complaints, try later."
- Duplicate check: if text similarity with the same citizen's open complaint is high, show "Looks similar to RG-… Open that instead?" with a "File anyway" option (logged for integrity).

### /citizen/[id]
- Header: ref no., status chip, SLA chip, department, current owner (pseudonym).
- **Timeline** (from `complaint_events`): every event with time, actor role, and plain-English text. Escalations and hand-offs are visible here.
- When status is `awaiting_citizen_verification`: a panel shows the officer's closure remark, evidence note, and "Auditor view: Genuine / Suspect (reasons)". Two buttons: **"Yes, it is fixed"** (confirm) and **"No, it is not fixed"** (opens a modal: reason code select + optional comment up to 500 chars). A countdown shows the days left in the verification window.
- Confirm -> POST `/api/complaints/[id]/verify {decision:"confirm"}` -> status `resolved_confirmed`, banner "Proven resolved."
- Reject -> `{decision:"reject", reason_code, comment}` -> status `rejected_reopened`, banner "Reopened and escalated to Supervisor."
- When `pending_citizen_info`: a form "Answer the officer's question" (resumes SLA).

### /officer
- Tabs: **My cases**, **Unassigned in department**, (Supervisor only) **Escalations**, **Department overview**.
- Row: ref no., title, SLA chip (green under 70%, amber 70 to 100%, red over 100%, grey paused), escalation level badge, last event.
- Sort default: most SLA used first. Row click -> `/officer/[id]`.

### /officer/[id]
- Left: complaint (text, zone, priority), **ownership history** (who, when, why), SLA clock with progress bar.
- Right: action panel (only actions allowed by the state machine are shown):
  - **Assign to me** (if unassigned).
  - **Hand off**: select officer in same department + **required reason** (min 10 chars). On submit: owner changes, event logged, SLA unchanged.
  - **Request info from citizen**: required question text. SLA pauses.
  - **Submit closure**: form with remark (min 20 chars), evidence type (none, inspection note, document reference, photo reference), evidence note. On submit the page shows "Auditing closure..." then the verdict card: verdict, score, reason codes, one-paragraph rationale, "served from cache" label if cached.
    - If **genuine**: "Sent to citizen for verification."
    - If **suspect/invalid**: "Closure returned. Add specifics or evidence and resubmit, or override with justification." Buttons: **Edit and resubmit**, **Override** (needs 30-char justification, logged).
- Supervisor extras: **Reassign** (not limited to hand-off), **Acknowledge escalation**.

### /scoreboard
- Hero line: "Closed is not resolved." Three big numbers: Filed, Closed by departments, **Proven resolved**; the gap between 2nd and 3rd is highlighted.
- Table of departments, sortable: Filed, Proven %, Closed-unproven %, Rejected %, Audit-flagged %, SLA breach %, flag icons. Row click -> `/scoreboard/[dept]`.
- Always read fresh data (no 60-second cache): the Must-Show Demo needs this view to update right after the citizen rejects.
- Show **Closure-verification rate** as its own column.
- Date range control uses simulated dates. Every public page has the **Synthetic data** banner.

### /case/[ref]
- Search box on `/scoreboard`: "Enter a reference number". Reads only `v_public_complaints`, `v_public_custody` and `v_public_timeline`.
- Top: ref no., department, category, zone, status chip, SLA chip, escalation level.
- **Who held it:** a horizontal bar split by holder, each labelled "OFF-014, 20 h", with a table underneath.
- **What happened:** list of actions with time and role. The words come from a fixed list per `event_type`, never from stored text.
- Footer: "Names, complaint text and comments are not public."

### /patterns
- Default filter: `CHRONIC_DELAY` and `HIGH_REJECTION` first, because GW-3 asks for delays and suspicious closures.
- Cards per flag: department, `OFF-xxx` or zone, flag type, the numbers, n, and the disclaimer. Filter by flag type.

### /metrics
- Shows the latest `eval_runs` row: dataset sizes, auditor confusion matrix, precision, recall, F1 with 95% intervals, baseline comparison, escalation correctness, integrity detector results, latency and cost. If no run: "No evaluation has been stored yet." Prominent caveat card (see `docs/EVAL.md` section 8).

### /admin
- **Time machine:** shows simulated now; buttons +1 day, +4 days, +15 days, reset to real time. **Each advance runs the sweep automatically.** (Use +4, not +6: after a rejection the clock is 60 h, so 96 h is 160% and gives L2. Six days would jump straight to L3.)
- **Run sweep now (debug only):** runs the escalation engine, shows how many actions were created.
- **Integrity panel:** list of flags (type, score, subject, details), buttons Dismiss / Confirm. Counts by detector.
- **Reset demo:** double-confirm modal, only when `DEMO_MODE=true`; reloads seed data.

## 4. State machine (complaint status)

```
filed -> assigned -> in_progress
in_progress <-> pending_citizen_info          (SLA paused while pending)
in_progress -> closure_submitted -> [auditor]
    [auditor genuine]  -> awaiting_citizen_verification
    [auditor suspect/invalid] -> closure_returned -> in_progress (resubmit) | awaiting_citizen_verification (override)
awaiting_citizen_verification -> resolved_confirmed        (citizen confirm only)
awaiting_citizen_verification -> rejected_reopened         (citizen reject) -> in_progress (new owner, new clock)
awaiting_citizen_verification -> closed_unverified         (window expired, sweep only)
resolved_confirmed -> rejected_reopened                    (citizen reopen once within 14 days)
```
Any other transition is rejected by `canTransition()` with HTTP 409.

## 5. Error and empty states (every screen)

Loading skeletons; empty states with a next action; permission denied (403) with a link home; not found (404); API failure toast with request id; auditor timeout -> "Audit service unavailable, closure kept pending, not approved."

