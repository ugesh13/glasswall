# Extra B: docs/Compliance.md and the Legal Prompt

> **Written before the build (28 and 29 Dec 2026) and kept as a record.** Some of it was built differently. What really runs: `README.md`, `docs/Architecture.md` and `docs/DECISIONS.md`. The open points for a real service are still open.

**Status of this section:** adapted from the "Your app works. Is it legal?" India edition kit you supplied (checked 1 Nov 2026 by its author), cut down to what applies to a **hackathon prototype with synthetic data and no real users**. **This is not legal advice.** Dates and rules below are from that kit and are [NEEDS VERIFICATION] before you repeat them in public. The honest framing: because no real personal data is collected, most duties are not triggered, but we build the pages and mechanisms **by design** so the prototype shows what a real deployment would need.

## B1. Applicability table (what applies to this prototype, honestly)

| Item from the kit | Applies? | What we do |
|---|---|---|
| Privacy notice (DPDP) | Design-for-compliance | `/privacy`: what the demo stores, why, retention, who sees it, rights |
| Terms of service | Yes (it is a public site) | `/terms`: demo only, synthetic data, no warranty, no real complaints |
| Grievance officer | Yes (and ironic if missing) | `/grievance`: named contact, 48 h acknowledgement and 15-day response targets for this prototype |
| Consent checkbox with proof | Yes | Unticked box on complaint form; `consent_log` stores user, document, version, time |
| Separate marketing consent | N/A (no marketing) | State "no marketing emails, no newsletters" |
| Unsubscribe | N/A | Same statement |
| Voice calls (`/call`) | Yes | Consent is asked before the first question and stored with its time. No sound reaches our server. The text is deleted after 7 days. Chrome sends the sound to Google to get text, and the page says so before the call |
| E-mails to offices | Yes | Drafts only. A person approves each one, and in demo mode only the team's own address can receive it |
| Trackers / cookies | Minimal | Only essential cookies: the session, and a random number per browser. It ties a caller's answers to the call and shows when a closure was confirmed from the officer's own browser. **No analytics, ads or tracking scripts.** A short cookie notice states this. No consent banner needed for essential cookies, but the notice is shown |
| Minors | Yes by exclusion | Site states 18+ only; complaint form says "Do not enter personal data of anyone, especially under-18s" |
| Data retention | Yes | Demo data is synthetic and reset on demand; real-user persona data (if any) deleted within 30 days |
| Data access and deletion | Mechanism | `/api/me/export` and `DELETE /api/me` (P2) |
| Breach reporting (DPDP, CERT-In 6 h) | Process only | One-paragraph incident plan in this file; no real users, so no real notification duty |
| Dark patterns (13 banned) | Yes | Design rules in Design.md: no fake urgency, equal-weight confirm/reject buttons, no pre-ticked boxes |
| AI labelling | Yes | Every auditor verdict labelled "AI-generated, judged from text only" |
| Refund / subscriptions / pricing | N/A | No payments, no subscriptions |
| Fake reviews, unsupported claims, SOC 2 | Yes | No testimonials, no "certified" claims, no "real-world accuracy" claims |
| Customer logos | Yes | None used. No government logos or emblems either, which also avoids implying official endorsement |
| Image / font / code licences | Yes | Public Sans is an open-licence font. Three photographs from Wikimedia Commons under CC BY-SA 4.0, credited on `/data-disclosure` (`docs/PHOTOS.md`). Library licences are in the README |
| Accessibility | Yes | WCAG 2.1 AA targets; `/accessibility` statement; axe tests |
| Sub-processor list | Yes (cheap) | `/data-disclosure` lists Supabase, Cloudflare (hosting and the AI model) and the speech service of the browser, each with its purpose |
| AI provider and user data | Yes | Complaint and closure text goes to Cloudflare Workers AI. Gemini's free service may use texts for training, so the program never sends it what a visitor typed |

## B2. Legal and compliance prompt (paste into Claude Code at M10)

```text
Act as a careful compliance engineer, NOT a lawyer. For the Glass Wall prototype (India,
synthetic data only, no payments, no marketing, no analytics trackers), do the following
and show evidence for each:
1. Create pages /privacy /terms /grievance /accessibility /data-disclosure using the draft text in
   docs/Compliance.md section B3. Fill ONLY facts that are true of this codebase; read the code to
   verify what is collected. If a placeholder in [BRACKETS] needs a human, leave it and list it.
2. Add a footer on every page with links to all five pages and the visible text
   "Synthetic demo data. This is not legal advice and not a real grievance service."
3. Consent: unticked checkbox on the complaint form linking /privacy and /terms; store consent_log
   (profile_id, document, version, time). Versions come from a constant in code.
4. Cookie notice: show a short notice that we use only essential session cookies and no
   analytics or advertising trackers. Verify by grepping for analytics SDKs and by listing
   all cookies set in the browser.
5. Retention: add a documented retention rule and a script `pnpm purge:demo` that deletes
   non-seed persona data older than 30 days.
6. Data access/deletion: implement GET /api/me/export and DELETE /api/me (anonymise complaints
   of the persona, delete consent_log and profile) with tests.
7. AI labelling: every auditor verdict UI shows "AI-generated. Judged from text only."
8. Dark patterns audit: list any urgency timers, pre-ticked boxes, hidden costs, asymmetric
   buttons, guilt copy. Remove them. The only countdown allowed is the real verification window.
9. Claims audit: grep the README, UI copy and docs for words like "certified", "secure",
   "accurate", "real-time", "trusted by", "SOC", "compliant" and any statistic. For each,
   either cite a source in docs/REFERENCES.md or reword to what is demonstrably true.
10. Licences: run a licence listing for dependencies; flag any GPL/AGPL or unknown; list fonts and
    their licences in README.
11. Accessibility: run axe on the main pages; fix critical and serious issues; check keyboard
    navigation and focus order; check contrast of every colour token.
Finish with: a table (item, status, evidence), a list of placeholders a human must fill, and the
sentence "This is not legal advice; a qualified lawyer should review before any real use."
```

## B3. Draft page text (short, honest, fill the brackets)

**/privacy (Privacy Notice, version 2026-12-30)**
*What this is:* Glass Wall is a hackathon prototype built by Team DEV BYTES. It is a demonstration, not a real grievance service. *What we collect:* if you use a demo persona, we store the complaint text you type, the actions taken on it, and technical logs (time, request id). We do not ask for your name, phone number, address, ID numbers or any real personal data. **Please do not enter any.** *Why:* only to run the demonstration. *Who sees it:* the team, and the services listed on /data-disclosure. Public pages show only aggregate numbers and pseudonymous labels, never your text. *How long:* demo data is deleted within 30 days of the hackathon result, or sooner on request. *Cookies:* essential session cookies only. No analytics or advertising trackers. *Your rights:* to access, correct or delete your data, and to withdraw consent, as easily as you gave it, by [email]. *Complaints:* see /grievance. *Children:* this site is for people aged 18 and over.

**/terms (Terms of Use)**
Demonstration only. Everything shown is synthetic. Do not submit real complaints, personal data, or content about real people or departments. Do not attempt to disrupt the service. No warranty; the service may be reset or removed at any time. The "AI audit" is an automated opinion about text and is not evidence of fact. Nothing here is legal advice. Governing law: India; courts at [city]. We may update these terms and will change the version date.

**/grievance (Grievance Officer)**
Name: [Ugesh Kumar or the member the team agrees on]. Role: Team lead, DEV BYTES. Email: [team email, to be filled]. We acknowledge complaints within 48 hours and aim to respond within 15 days. Topics: privacy, content, accessibility, security issues. For security reports, mark the subject "SECURITY".

**/data-disclosure (Synthetic data and sub-processors)**
All cases, people, departments and numbers in this demo are synthetic. The structure imitates CPGRAMS-style grievance records for realism; it is not CPGRAMS data and has no connection to any government system. Services used: Supabase (database and login, region [region]), Cloudflare (hosting), Anthropic (AI audit of complaint and closure text). No advertising or analytics providers.

**/accessibility**
We aim for WCAG 2.1 AA. Known gaps: [list honestly after the axe run, e.g. 3D hero is decorative and has a text summary]. Report issues via /grievance.

**Incident plan (4 lines):** if a secret leaks, rotate it within the hour, redeploy, scan history, note it in the team log. If real personal data is found in the demo, delete it, tell the grievance contact, and remove public exposure. (A real service would also owe notices to the Data Protection Board and CERT-In; CERT-In asks for reporting within 6 hours per the kit above. [NEEDS VERIFICATION])

