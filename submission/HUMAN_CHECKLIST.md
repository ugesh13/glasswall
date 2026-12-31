# What only a person can do

**For:** Ugesh, Raghvendra and Riya. In the order of the day. Everything here is **not verified** until somebody has done it and ticked it. Times are Indian time on 31 December 2026.

**The last deployment is planned before 3 PM.** Points 3 and 5 change the website, so do them before that or leave them out. The website already says honestly what is missing.

**After every new deployment**, check that the main story still works (3 minutes), then log in as Admin and press "Reset the demo":
`BASE_URL=https://glasswall.ugesh-official13.workers.dev pnpm exec playwright test --project=golden --no-deps` (in Git Bash). It must say "1 passed". If not, go back to the submitted version: `pnpm exec wrangler rollback 7c261128-79bb-433d-af93-1ce37f6c86bb --name glasswall -m "back to the submitted version" -y`

---

### ☐ 1. Speak to the helpline on a computer (Ugesh or Raghvendra, 5 minutes)

1. Chrome, https://glasswall.ugesh-official13.workers.dev/call/check. Choose English, press "Test the microphone", allow it, say *"The street light near the park is off."* Then press "Play a sentence".
   **Expected:** the lines "Listening" and "Reading aloud" say "Pass", and your sentence appears.
2. `/call`, choose English, "Call the Glass Wall helpline". Answer by voice: "Yes", "Report a problem", then *"The street light near the park gate in Hebbal has been off for two weeks."*
   **Expected:** you hear each question, your answers appear, and at the end you hear and see a case number and a six-digit code.
3. Write the result into `docs/BLOCKERS.md`: device, browser, what worked.

**If it does not work:** the page says why. "Type instead" always works. Use it in the video.

### ☐ 2. The same on an Android phone in Chrome (Raghvendra, 5 minutes)

Same steps. Use mobile data, not the college network. Firefox cannot turn speech into text, so there you can only type. Nobody has tried an iPhone.

### ☐ 3. Contact details (Ugesh, 5 minutes, before 3 PM)

1. Open `src/lib/site.ts`. Fill in name, e-mail and city. Use an address that somebody reads: the pages `/grievance` and `/terms` promise a receipt within 48 hours and an answer within 15 days.
2. `pnpm run deploy`, then open `/grievance`.
   **Expected:** no text in square brackets.

**Without it:** the pages show "[team email, to be filled in]".

### ☐ 4. The paid plan of Cloudflare, yes or no (Ugesh, 5 minutes)

**Our advice: yes, for one month, 5 dollars.** The slowest 1% of our requests need more than 110 ms of computing time, and the free plan promises 10 ms. Nothing has failed so far, but Cloudflare may stop such requests on a day with many visitors.
Cloudflare dashboard, Workers & Pages, Plans, "Workers Paid". Cancel after 5 January.
**Expected:** nothing changes on the site. The free amount of the AI stays the same, and after that it would cost about 15 cents for 1,000 audits. The site itself stops at 500 a day.

### ☐ 5. Hindi (a native speaker, 30 minutes, optional)

1. Read `docs/hindi-review.md`. Tick or correct each line.
2. Put corrections into the file that the list names, set `"VOICE_HI_REVIEWED": "true"` in `wrangler.jsonc`, run `pnpm run deploy`.
   **Expected:** the note "not yet reviewed by a native speaker" is gone from `/call`.

**Without it:** record the video in English and do not say "it speaks Hindi".

### ☐ 6. Read 30 synthetic cases (Riya, 30 minutes)

Open `data/synth/review-30.md`. Does each text sound like a real complaint? Does the label fit? Write date, name and findings into `docs/DATA.md`, step 6. Then change the last sentence of answer 30 in `submission/JUDGE_QA.md`.

### ☐ 7. Read the judge answers (Riya and everybody, 30 minutes)

`submission/JUDGE_QA.md`. Say answers 1, 3, 4, 6, 21, 22, 23, 29 and 30 out loud.

### ☐ 8. Close the sign-up in Supabase (Ugesh, 1 minute)

Supabase dashboard, project glasswall-dev, Authentication, Sign In / Providers, switch **off** "Allow new users to sign up", save. Our site has no sign-up, so nothing changes for visitors.
**Expected:** all demo persons can still log in on `/login`. Try one.

### ☐ 9. Record the video (Riya and Raghvendra, 2 hours)

Follow `submission/VIDEO_PLAN.md`. Start with its checklist (reset once, clock on real time).
**Expected:** 4:30 to 4:50, every scene on the live site. Upload it, open the link in an **incognito window** and on a phone.

### ☐ 10. Make the repository public, or give access (Ugesh, 15 minutes)

Read `submission/REPO_FOR_JUDGES.md`. Decide about the files and the licence, then run the four commands.
**Expected:** https://github.com/ugesh13/glasswall opens in an incognito window.
Then put the address into `REPO_URL` in `src/lib/site.ts` (optional, needs a deployment) and into the form.

### ☐ 11. Submit on Unstop, **by 8 PM** (Ugesh)

1. Copy the texts from `submission/UNSTOP_FORM.md`. Fill in the two links that are missing: repository and video.
2. Submit, and **save a screenshot of the confirmation**.
3. **A second person on another device** opens every link that you submitted: live site, repository, video.

The deadline is 11:59 PM. The hours after 8 PM are for problems with the form.

### ☐ 12. Try the site where you will show it (everybody, before the demo day)

Open the live site on the network and on the phone of that day. Pages needed 1 to 2 seconds from our network.
**If it is slow:** use the hotspot of another provider. `/cdn-cgi/trace` shows where you are served from: `colo=BOM` or `DEL` is good.

---

## Optional

| What | How | Without it |
|---|---|---|
| Robot check on `/call` | Turnstile: `docs/Setup.md`, "The robot check on /call". Two settings and a deployment | Only the request limits protect the page |
| `TEST_MAIL_TO` | `pnpm exec wrangler secret put TEST_MAIL_TO --name glasswall` | No difference. No mail service is connected, so nothing is sent either way |
| Nightly reset during 1 to 5 January | `"DEMO_DAILY_RESET": "true"` in `wrangler.jsonc` and a deployment. Every night at 02:00 the demo goes back to 1,500 cases | Somebody presses "Reset the demo" before each demo |

## After the hackathon

- Change the shared password of the demo persons, or delete the project: `docs/SECURITY-STATUS.md`.
- `/privacy` promises that the demo data is deleted within 30 days of the result. Put a reminder into your calendar.
