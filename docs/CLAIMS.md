# Every number and claim, checked again on 31 December 2026

What the README, the website, the submission texts and the video say, where it comes from, and whether it is still true. "Counted again" means that we ran the calculation today and did not copy an older number. Times are Indian time.

## 1. Real public data (Bengaluru reality check)

Source: the export of Sahaaya 2.0 by Vivek Matthew, fixed version `d5f684c4`, file checksum `cd7c2069…`, licence ODbL 1.0.

| Claim | Value | How it was checked today | Result |
|---|---|---|---|
| Complaints counted | 1,315,533 | Counted again from the raw file at 04:47 with a second, separate program (Python). The website's numbers come from a TypeScript program | Same |
| Rows in the file, rows left out | 1,316,505 and 972 (date impossible, or ward or category empty) | Same count | Same |
| Marked closed | 1,228,233, which is **93.4%** | Same count: 93.36% | Same |
| Closed complaints with a rating | 40,794, which is **3.3%** ("3 in 100") | Same count: 3.32% | Same |
| One star | 15,087, which is **37.0% of the ratings** | Same count: 36.98% | Same |
| Period | 8 Feb 2020 to 6 Dec 2026 | First and last date in the file | Same |
| The website shows these totals | | The database function `public_reality_check()` | Same |

**What it does not show:** that closed complaints were not solved. It shows that almost nobody outside the department has said so. Never say "93% are fake".

## 2. How good the audit is

Scored again at 04:49 from the saved answers with `pnpm eval --split test` (and `--model …`). The stored runs on `/metrics` are the source.

| Claim | Value | Stored run | Result |
|---|---|---|---|
| Gemma 4 26B caught unsupported closures | **135 of 136** (99.3%) | `9fe3b6bf` | Same |
| Gemma doubted honest closures | **0 of 144** | `9fe3b6bf` | Same |
| Gemma's F1 | **0.996** (0.9963) | `9fe3b6bf` | Same |
| Gemma's answer time | half within 1.5 s, 95% within 2.8 s (1,455 and 2,814 ms) | `9fe3b6bf` | Same. Measured on 31 Dec from our computer |
| Claude Sonnet 5.6 | 136 of 136, doubted 4 of 144, precision 136 of 140, F1 0.986 (0.9855) | `be6eede0` | Same |
| Simple rule | 56 of 136 (41.2%), precision 56 of 61, doubted 5 of 144, F1 0.569 | in both runs | Same |
| Instructions hidden in a closure | 0 of 20 accepted because of it, for both models | both runs | Same |
| Cases | 300, of them 280 scored and 20 marked as ambiguous before scoring | dataset `40ddf65a46a4` | Same |
| 40 difficult closures (31 Dec) | Gemma **38 of 40**, GLM 4.7 Flash 35 of 40 | `700f6beb` and `380b2d2a`, asked once at 05:23 and 05:24 | New. `docs/EVAL.md`, D9 |
| **Less flattering, and said openly** | Gemma's two misses: a specific remark that answers a slightly different problem (6 of 8 found) | `700f6beb` | New on `/metrics`, in the README and in the judge answers |
| **Also said openly** | Of the 20 ambiguous cases, Gemma called 11 "genuine", Claude 1. Gemma is milder with borderline texts | both runs | New in the judge answers |

**What it does not show:** real-world accuracy. We wrote and labelled the cases, and they are easy for current models.

## 3. Escalation and manipulation

| Claim | Value | How it was checked today | Result |
|---|---|---|---|
| Escalation level correct | **1,500 of 1,500** | Scored again. A second, separate program works out the expected level | Same |
| Missed or wrong escalations | 0 of 442, and 0 of 1,453 | Same run | Same |
| Planted manipulation found | 2 floods, 1 burst, 3 self-confirmations, 1 group of copied texts, and no false alarm. 3 harmless look-alikes were not flagged | Same run | Same |

**What it does not show:** that a clever attacker is found. We planted these patterns ourselves.

## 4. Limits and costs

| Claim | Value | Source | Result |
|---|---|---|---|
| Free audits a day | **about 720** | 10,000 free units a day ([Cloudflare](https://developers.cloudflare.com/workers-ai/platform/pricing/)), 13.8 units per audit in run `9fe3b6bf`: 724 | Same. It is a calculation, nobody ran 720 audits in a day |
| The site stops at | **500 a day**, one network 200, one browser 60, the last 100 for new visitors | `wrangler.jsonc`, `src/lib/services/audit-budget.ts` and its tests | Correct |
| New audits from | 05:30 | 00:00 UTC, the day of Cloudflare | Correct |
| List price | 0.15 dollars for 1,000 audits | Run `9fe3b6bf` | Same |
| A new remark is judged in | 2 to 4 seconds | Live: 3.4 s on 30 Dec. Today's values are in `docs/FINAL_CHECK.md` | See there |

## 5. Rules of the workflow

| Claim | Where in the code | Result |
|---|---|---|
| The citizen has 7 days to answer, then the case counts as "closed unverified" | `src/lib/services/verify.ts:11` | Correct |
| Reopening is possible once, within 14 days | `verify.ts:12,53` | Correct |
| After a rejection the time limit is half as long | `src/lib/sla.ts:13` | Correct |
| Three levels of escalation | `src/lib/escalation.ts` | Correct |
| Deadlines are checked every 30 minutes | `wrangler.jsonc`, live: last check on `/api/health` | Correct |
| At most 5 complaints an hour per person | `src/lib/api/limits.ts:8` | Correct |
| A flag needs at least 15 cases | `src/lib/patterns.ts:2` | Correct |
| Four detectors for manipulation, six kinds of pattern flags | `src/lib/integrity.ts`, `src/lib/patterns.ts:15` | Correct |
| A call is deleted after 7 days | `src/lib/services/sweep.ts:29` | Correct |
| Only a confirmation of the citizen makes a case proven, also in the database | Trigger in the database, `tests/integration/lifecycle.test.ts` | Correct |

## 6. The demo data and the system

| Claim | Value | How it was checked today | Result |
|---|---|---|---|
| Synthetic cases | 1,500 after a reset. During the day it is a few more, because visitors file cases | Counted in the database | Correct |
| Departments, categories | 8 and 32 | Counted in the database | Correct |
| Wards, offices and helplines | 369 and 13 | Counted in the database | Correct |
| Public views | 7, without names and free text | Counted, and read as a stranger through the database's own address. 20 of 20 tables refuse | Correct |
| Tests | see `docs/FINAL_CHECK.md` | Run again for the final version | See there |
| Setup takes "about 10 minutes", tests "about 3 minutes" | | Measured in `submission/README_FINAL_CHECK.md` | See there |

## 7. Statements without a number

| Statement | State |
|---|---|
| "The city proposed for Sahaaya 3.0 that the citizen confirms before a case is closed" | Read again on 31 Dec at 04:00, link and quote in `docs/MARKET_GAP.md`. It is a proposal. We found no sign that it is live |
| "The e-mails are drafts, this site sends nothing" | Correct. No mail service is connected |
| "There is no telephone number, the call runs in the browser" | Correct |
| "The helpline speaks English and Hindi" | The texts exist. **Not verified:** no native speaker has read the Hindi, and nobody has used a real voice. The website says so |
| "Real public counts, no personal data" | Correct. Only totals per ward, category and year are stored |
| Promises to visitors on `/grievance` (answer within 48 hours and 15 days) and `/privacy` (deleted 30 days after the result) | **The team has to keep them.** They need a real contact in `src/lib/site.ts` |

## 8. Corrected or removed today

| Before | Now | Why |
|---|---|---|
| "announced" confirmation in Sahaaya 3.0 | "proposed" | The source says "proposed safeguard" |
| "The site stops at 300 audits" | 500, shared out | The limit was changed |
| "Approve and send" | "Approve", then "Approved, not sent" | Nothing is sent |
| "One demo takes about 60 requests" | removed | Nobody measured it |
| Voice as a difference to Sahaaya 3.0 | removed | Sahaaya 3.0 plans voice notes too |
