# Progress log

(The agent appends 3 lines after every milestone.)

## 29 Dec: M0 to M4, foundation, database, sign-in, rules, complaint flow (`b030a39`)
- Built: schema with access rules, two database roles, pure functions for time limits, states and escalation, services for the whole flow.
- Checked: unit tests for every rule, database tests on an in-memory Postgres.
- Open: nothing.

## 29 Dec: M5 and M6, closure audit, citizen decision, escalation (`5d21e92`)
- Built: fixed checks, auditor with prompt version 2, retry, saved answers, override, 7-day window, deadline check by timer.
- Checked: weak remark returned, specific remark passed, second rejection goes to the department head, escalation exactly once.
- Open: a live call needs an Anthropic key.

## 29 Dec: M7, synthetic data and evaluation (`c6a86eb`, `b22b4c8`)
- Built: 1,500 cases from seed 42, held-out split of 300, baselines, confidence intervals, stored run.
- Checked: precision 97.1%, recall 100%, simple rule 91.8% and 41.2%, escalation 1,500 of 1,500.
- Open: nobody has read the 30 review cases yet.

## 29 Dec: M8 and M9, public views and screens (`788275b`, `e1d5b7f`)
- Built: landing page with the 3D wall, scoreboard, case pages, patterns, metrics, and the areas for citizen, officer and admin.
- Checked: golden path by clicking only, no names or numbers in public answers.
- Open: nothing.

## 29 Dec: M10, hardening (`a88f06b`, `2160acf`)
- Fixed: lost first clicks, tables that a keyboard could not reach, pages widened by long words, one dependency advisory. Added: retention script, auditor tests, CI, secret scan.
- Checked: every page at 1440 and 320 pixels with axe (WCAG 2.2 AA), security table in `docs/SECURITY-STATUS.md`.
- Open: contact details on `/grievance`.
