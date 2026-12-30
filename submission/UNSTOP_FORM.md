# Unstop form: what to paste

The limits of the form are not known, so each text exists in three lengths. Copy the longest one that fits.

| Field | Value |
|---|---|
| Team name | DEV BYTES |
| Team members | Ugesh Kumar (lead), Raghvendra Basarwar, Riya Sharma |
| Track | Glass Wall: GovTech |
| Problem statement code | GW-3 |
| Project name | Glass Wall |
| One line | Closed is not resolved: a complaint counts as solved only when the citizen confirms it. |
| Live demo URL | https://glasswall.ugesh-official13.workers.dev |
| Repository URL | `PASTE_AFTER_THE_REPO_IS_PUBLIC` (it will be https://github.com/ugesh13/glasswall) |
| Video URL | `PASTE_AFTER_UPLOAD` |
| How to try it | Open `/login` and choose a demo person. No password is needed |

**The repository is private at the moment.** Judges cannot open the link before somebody makes it public or gives them access. The steps are in `HUMAN_CHECKLIST.md`.

## Project details

### About 100 words

```text
Glass Wall makes "resolved" something a complaint system must prove. A department can only submit a closure. An AI auditor sends empty closing notes back. Then the citizen confirms or rejects, on the website or in a browser call. Only a confirmation counts as "proven resolved". A rejection or a missed deadline moves the case up by itself. The public sees who held each case and for how long, without personal data, and the gap between closed and proven for every department. Built with Next.js, Supabase, Cloudflare Workers and Workers AI. All cases and people are synthetic. A separate section shows real public counts from Bengaluru.
```

### About 200 words

```text
Complaint portals count a case as resolved when the department says so. In Bengaluru's public data, 93.4% of 1.3 million complaints are marked closed, and 3.3% of those have a rating from the citizen.

Glass Wall makes "resolved" something the system must prove. A department can only submit a closure. An AI auditor checks whether the closing note names real work that fits the complaint, and sends empty ones back. Then the citizen confirms or rejects, on the website or in a browser call without an account. Only a confirmation creates "proven resolved". Without an answer the case counts in public as "closed, not proven". A rejection or a missed deadline moves the case up through three levels and prepares a draft of an e-mail, which a person has to approve.

The public sees who held each case and for how long, without personal data. A scoreboard shows the gap between closed and proven, and a pattern page flags chronic delays and suspicious closures for review.

Technologies: Next.js, TypeScript, Tailwind, three.js, Supabase (Postgres, Row Level Security), Cloudflare Workers and Workers AI, Vitest, Playwright.

Data: all cases and people are synthetic. The Bengaluru counts are real public data (ODbL) without personal data. Not implemented: telephone number, SMS, real login, sending e-mails, any connection to a government system.
```

### About 300 words

```text
Complaint portals count a case as resolved when the department says so. The closing note can be a stock phrase, and nobody outside has to agree. In Bengaluru's public data, 93.4% of 1.3 million complaints are marked closed, and 3.3% of those have a rating from the citizen.

Glass Wall makes "resolved" something the system must prove.

A department can only submit a closure. An AI auditor (Gemma 4 on Cloudflare) checks whether the closing note names real work that fits the complaint, and sends empty ones back with reasons. Then the citizen confirms or rejects, on the website or in a browser call without an account. Only a confirmation creates "proven resolved", and the database enforces it. Without an answer the case counts in public as "closed, not proven". A rejection or a missed deadline moves the case up through three levels and prepares a draft of an e-mail to the responsible office. A person has to approve it, and this demo sends nothing.

The public sees who held each case and for how long, without personal data. A scoreboard shows the gap between closed and proven for each department. A pattern page flags chronic delays and suspicious closures for a person to review.

Measured on synthetic cases that we made ourselves: the escalation level was correct in 1,500 of 1,500 cases, and the auditor caught 135 of 136 unsupported closures and doubted 0 of 144 honest ones. This shows that the mechanism works. It is not real-world accuracy.

Technologies: Next.js, TypeScript, Tailwind, three.js, Supabase (Postgres, Row Level Security), Cloudflare Workers and Workers AI, Vitest, Playwright.

Data: all cases and people are synthetic. The Bengaluru counts are real public data (BBMP Citizen Grievances, ODbL) without personal data. Not implemented: telephone number, SMS, map, photo checks, real login, sending e-mails, any connection to a government system.
```

## Before you press "Submit"

1. The video and the repository open in an **incognito window**.
2. The live demo opens on a phone that is not on the college network.
3. After submitting: save a screenshot of the confirmation, and let a second person open every link on another device.
