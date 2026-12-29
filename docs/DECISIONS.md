# Decisions

What was decided during the build, and where it differs from the kit. Newest facts win over the older documents.

| # | Decision | Why | What it costs |
|---|---|---|---|
| 1 | **Cloudflare Workers instead of Vercel** | The team lead asked for Cloudflare | Next.js does not run on Workers by itself, see 2 |
| 2 | **vinext** runs the Next.js App Router code on Vite and Workers | It is Cloudflare's current recommendation for new Next.js projects | A younger tool. We found and worked around a few differences, for example missing route params (`src/lib/api/handler.ts`) |
| 3 | **Two own database roles instead of the service-role key.** `glasswall_app` runs the site, `glasswall_ops` owns the schema and never leaves a developer's computer | The service-role key ignores all access rules. If the site leaks, `glasswall_app` still cannot delete cases, change the timeline or read the answer key | A bootstrap script has to be run once |
| 4 | **Direct Postgres through Hyperdrive** instead of the Supabase data client | Several steps have to succeed or fail together (a rejection writes the answer, the new owner, the new clock, the hand-off, the escalation and the timeline) | SQL is written by hand, always with parameters |
| 5 | **Plain three.js** instead of React Three Fiber, own icons and components instead of a kit | One 3D scene. Smaller download and our own look | More of our own code |
| 6 | **The glass wall shows 120 real demo cases.** Clear means proven, frosted means not proven, cracked means rejected | The picture is the data. There is a text and a 2D version for people without WebGL or with reduced motion | None |
| 7 | **The audit never approves by default.** Error, cut-off or strange answers become "unavailable" | A broken service must not close cases | An officer has to send it again |
| 8 | **Saved audits for the dataset and the demo texts**, always labelled "served from cache" | The demo works without network access to the model and costs nothing | A new remark needs a live key |
| 9 | **Prompt version 2, locked in git before the test split was used** | Version 1 wrongly returned 45 of 96 short but honest closures of the development set | None |
| 10 | **Days inside a remark move with the demo reset** | Otherwise a case filed today would mention work done weeks ago | A small rule exists twice, in TypeScript and SQL. A test compares both |
| 11 | **Buttons stay switched off until the page is ready** (`src/components/forms/ready.tsx`) | On a slow first visit a click could be lost | About a second of waiting on the first visit |
| 12 | **No caching of public pages** | The scoreboard has to change at once after a rejection, and each page has its own script nonce | First byte after about one second |
| 13 | **Supervisors can also close a case.** If the citizen rejects that, it goes to the department head | Nobody should judge a complaint about their own work | One rule more |
