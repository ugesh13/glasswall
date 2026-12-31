# Final check, 31 Dec 2026

The evidence for the submitted version. Every line was run on 31 Dec 2026 by Claude Code unless it says otherwise. Times are Indian time.

## 1. The way back

| What | Value |
|---|---|
| Good version before this work | `8c8961a2-d2c0-4091-82bb-fec5a1654339`, deployed 31 Dec 01:11 |
| Commit of that version | `42d7d3c`, tag `pre-final` |
| Go back to it | `pnpm exec wrangler rollback 8c8961a2-d2c0-4091-82bb-fec5a1654339 --name glasswall -m "back to pre-final" -y` |
| Was the command tried? | Yes, 03:46. We rolled back to the version that was already live, so nobody saw a change. Answer: `SUCCESS Worker Version 8c8961a2… 100%`. The site answered 200 afterwards |

A rollback changes only the code. Migrations stay in the database. 0018 and later only add things, so the old code still works with them.

The version that was tried first and replaced (`5df0950a…`, 05:30) has one known fault, see bug 23. Do not go back to it.

## 2. Before the work started (03:50)

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | no findings |
| `pnpm test` | 405 passed, 0 failed, 0 skipped, 28 files |
| `pnpm audit` | no known vulnerabilities |

## 3. The submitted version

| What | Value |
|---|---|
| Commit | `6658968`, tag `submission-2026-12-31`, the head of `main` when it was deployed. Later commits change documents only |
| Cloudflare version | `7c261128-79bb-433d-af93-1ce37f6c86bb`, deployed 05:41 |
| `pnpm lint`, `pnpm typecheck` | no findings |
| `pnpm test` | **500 passed**, 0 failed, 0 skipped, 37 files (05:39) |
| `pnpm audit` | no known vulnerabilities (05:28) |
| `gitleaks`, full history of all branches | no leaks, 11.01 MB (05:18) |
| Search for secrets in the build | 592 files, 6 secret values, 0 found |
| GitHub checks for this commit | green: lint, types, tests, build, run `52867999267` |
| Browser tests against the **live site** | **68 passed**, 0 failed, 0 skipped, 3.1 minutes (05:42 to 05:45) |
| Served from | `colo=MRS` (Marseille), seen from our network in India |

**Stored test runs on `/metrics`**

| Run | Model | Cases |
|---|---|---|
| `9fe3b6bf-ccc2-4bbd-ac23-d39a43cdd5f4` | Gemma 4 26B, judges on the site | held-out, 300 |
| `be6eede0-c134-4f53-8bb4-f2412c181e50` | Claude Sonnet 5.6 | held-out, 300 |
| `700f6beb-c137-4b12-88cc-dffebd7cdf40` | Gemma 4 26B | 40 difficult closures |
| `380b2d2a-1585-4168-8d89-9f8343bf1e0d` | GLM 4.7 Flash, not used on the site | 40 difficult closures |

## 4. On the live site

| Check | Result |
|---|---|
| **Golden path, three times in a row** | passed at 05:46 (24.6 s), 05:47 (22.7 s) and 05:48 (25.4 s). It also passed inside the full run at 05:44 |
| Golden path with the keyboard only | passed. Every control was reached with Tab and showed the focus |
| All six demo persons log in | Asha, Ravi, OFF-014, OFF-021, SUP-02, Admin: each lands on the right page |
| A complaint by voice | Typed call: passed from the first call to the case number. Speech: passed with a **simulated** microphone. **A real voice was not tried** |
| The second call says "no" | The case is open again, one level higher, and the e-mail draft is there |
| E-mail draft, three buttons | Copy, Open in my mail app and Download .eml give the same text. State: "Approved, not sent". Nothing is sent |
| Somebody else's case | Ravi opens Asha's case: "We could not find that", and nothing of it is in the page. This page answers 200, because the signed-in areas send their headers before they know. The API answers 404 |
| Public page of a case | none of the words of the citizen, the officer's note or the code |
| `/metrics` | equals the stored run `9fe3b6bf`: 135 right and 1 missed of 136, 0 of 144, F1 0.996, simple rule 91.8% and 41.2%, 1,500 of 1,500 |
| Real data on `/scoreboard` | 1,315,533 complaints, 93.4%, 3.3%, 37.0%: equal to `docs/CLAIMS.md` |
| `/call/check` | passed with simulated devices, including each error text |
| Accessibility (axe, WCAG 2.2 A and AA) | no violation on 19 pages at 1440 and at 320 pixels, and on the screens of a case and of a call |
| Without JavaScript | all 15 public pages can be read. Logging in and calling need JavaScript |
| `/robots.txt`, `/sitemap.xml` | 200 |
| Unknown page, case or department | 404 |
| Admin page as a citizen, officer page as a citizen | 403 |
| Private pages without a login | sent to `/login` and back |
| **Reset while three others work** | 3.6 s. 17 pages loaded meanwhile, none broken. The officer whose case had vanished reads "Not found, or not yours to see.", the citizen "We could not find that" |

**Two closures typed by hand and judged live (05:50, case GW/2026/ROA/001504)**

| Text | Verdict | Model | Tokens in / out | Time of the model | From click to answer |
|---|---|---|---|---|---|
| "Our team looked into the matter of the lamps near the market and suitable steps have been taken as per norms." | suspect, 35 | `@cf/google/gemma-4-26b-a4b-it` on Workers AI | 1,299 / 101 | 1.2 s | 2.5 s |
| "Fitted two new 70 W LED lamps beside the flower market steps on 31 December at 05:10 and replaced the blown fuse in box FM-3. Both lamps were burning when we left. Job card 88214." | genuine, 95 | the same | 1,332 / 97 | 1.5 s | 3.0 s |

**The e-mail of this case, copied from the live site**

```text
GW/2026/ROA/001504: Streetlight not working, escalated to level 1

This is a message of the Glass Wall prototype. The case is synthetic.

To: Greater Bengaluru Authority helpline

Case GW/2026/ROA/001504 was escalated to the department supervisor on 31 Dec 2026, because the citizen said the problem is not fixed.

Department: Department of Roads and Streetlights
Problem: Streetlight not working
Ward: not known
Filed: 31 Dec 2026
Open for: 0m. Time limit: 5d.
What the department says: the work is done (31 Dec 2026)
What the citizen says: The citizen answered: it is not fixed.

Please look into the case and answer in the system.
Public record, without personal data:
https://glasswall.ugesh-official13.workers.dev/case/GW-2026-ROA-001504
```

It contains no name, no telephone number and none of the words that the citizen or the officer wrote.

## 5. Speed

Measured from our network at 05:52, median of 5 requests, a new connection each time. Most of the time is the way to Marseille and back, which we cannot change.

| Page | First byte | Complete | Database queries |
|---|---|---|---|
| `/patterns` | 1.00 s | 1.39 s | 3 |
| `/scoreboard` | 1.15 s | 1.39 s | 6 |
| `/scoreboard/ROA` | 1.07 s | 1.38 s | 6 |
| `/login` | 0.94 s | 1.32 s | 0 |
| `/` | 1.10 s | 1.32 s | 9 |
| `/case/GW-2026-ROA-000001` | 1.12 s | 1.32 s | 5 |
| `/how-it-works` | 0.91 s | 1.26 s | 0 |
| `/metrics` | 0.99 s | 1.22 s | 2 |

These are the slowest eight. `/login` asks the database nothing and still needs 1.3 seconds, so the network decides, not our code. Signed-in pages, counted on our computer: `/citizen` 3 queries, a case of a citizen 8, `/officer` 6, a case of an officer 11, `/admin` 7. No page asks once per row.

`Server-Timing` on the live API: `/api/health` 53 ms in total with 1 query, `/api/public/scoreboard` 330 ms with 3 queries.

A click inside the site, from the click to the finished page (05:54, 3 tries each): `/scoreboard` 0.6 s, `/metrics` 0.3 to 0.4 s, a department 0.5 to 0.9 s, `/patterns` 0.4 to 0.5 s.

## 6. The last live actions

| Time | What | Result |
|---|---|---|
| 06:00:46 | The timer ran by itself on the submitted version | `lastSweepAt` 00:30:46 UTC on `/api/health`, no warnings |
| 06:01:18 | **One reset of the demo**, as the last action | 1,500 cases, clock on real time |
| 06:01 | `/scoreboard` after the reset | Filed 1,500, closed by departments 1,433, proven resolved 935, not proven 498 |
| 06:01 | `/metrics` after the reset | unchanged, all numbers of section 4 |

## 7. Not verified

- A real voice and a real phone. Speech was tested with a simulated microphone only.
- The Hindi sentences: no native speaker has read them.
- How the site behaves with many visitors at once, and from other networks than ours.
- The free plan of Cloudflare on a busy day: about 1% of our requests need more computing time than it promises. We saw no failed request.
- The labels of the test cases by an independent person.
