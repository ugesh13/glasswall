# Blockers and open questions

Nothing blocks the demo. These points need a person from the team.

| Open point | Who | Where |
|---|---|---|
| Optional: an Anthropic key, if Claude shall judge live closures instead of the free model | Ugesh | `docs/Setup.md`, part C |
| **Not verified:** Gemini as a provider. The code and its tests with fake answers exist, but nobody has called the real service, because we have no key | Ugesh | `src/lib/ai/gemini.ts` |
| **Not verified:** sending e-mail. The account has no domain of its own, so Cloudflare Email Service cannot send. Approved e-mails end as "Approved, not sent" with the reason | Ugesh | `src/lib/mail.ts` |
| **Not verified:** the number 139 of Rail Madad. The site refused our visits, so the number is stored but not shown | Team | `data/directory/offices.json` |
| **Not verified: the helpline with a real voice.** Tests used typed answers and a stand-in for the speech recognition. Start with `/call/check`, then file one case on `/call`. The six steps are in `docs/Phone.md`, "Test with a real voice". Chrome on a computer and Chrome on an Android phone | Ugesh or Raghvendra | `docs/Phone.md` |
| **Not verified:** the Hindi sentences of the helpline. They were written by the AI assistant and need a native speaker. Until then the page says so | Team | `docs/hindi-review.md`, then `VOICE_HI_REVIEWED` |
| **Not verified:** when Sahaaya 3.0 starts and how it will show closures without an answer. Several press articles could only be seen as search results | Riya | `docs/MARKET_GAP.md` |
| Optional: Cloudflare Turnstile for `/call`. Until both settings exist, only rate limits protect the page | Ugesh | `docs/Setup.md`, part C |
| **Not found:** a phone number or e-mail address of the five corporation offices on a page that we could open. The helpline 1533 is shown instead | Team | `docs/DATA.md`, part 3 |
| Name, email and city for the grievance page and the terms | Team | `src/lib/site.ts`, then `pnpm run deploy` |
| Read 30 random cases and write date, name and findings into `docs/DATA.md`, step 6 | Riya | `data/synth/review-30.md` |
| Choose a licence and add a `LICENSE` file | Team | repo root, `README.md` |
| Decide which internal notes stay in the repo before it becomes public (JudgeQA, RiyaBrief, MARKET_GAP, SCHEDULE, KICKOFF_PROMPT) | Ugesh | `docs/` |
| **Decide about the Cloudflare paid plan, 5 dollars a month.** Our slowest requests need ten times the CPU time that the free plan promises. No request failed so far | Ugesh | `docs/Setup.md`, "Good to know" |
| Open the live link on the network of the demo day and on two phones with different providers. If it is slow, use another network | Team | see "Slow on some networks" below |
| Demo video, and the video link in `README.md` | Riya | `submission/VIDEO_PLAN.md` |

## Problems that took more than one attempt

- **The frosted glass looked like cardboard.** three.js does not build the smaller copies of a picture that is copied from the screen, so the blur had nothing to read. The film now builds them itself (`src/components/film/lane-act.ts`).
- **The film stopped for a moment at the first street picture.** The computer prepared the drawing programs only when they were needed. They are now prepared while the visitor still looks at the wall.
- **Lost first click on the live site.** The page was visible at 2.4 s but reacted at 4.8 s. Cause: buttons were shown before the script had loaded. Fixed for all forms, with a test that fails without the fix.
- **Impossible dates in remarks after a reset.** Texts named fixed days while the cases moved. Fixed in the generator and in the reset, see decision 10.
- **Pages got as wide as the longest word.** Found with a complaint that contained a long web address. Fixed in the base styles, with a test.
- **The 3D wall stayed invisible for several seconds on a busy computer.** Its opening counted drawn frames instead of real time. It now follows the clock, draws a coarser picture on slow computers, and falls back to the still wall if even that is too slow (`src/components/wall/pace.ts`, with a test).
- **Demo runs stopped with "Too many complaints".** The limit of 5 per hour counted every request, even a duplicate warning or a typing mistake. It now counts only complaints that were really filed, and the demo reset clears that count.
- **Slow on some networks.** On the mobile network of the team, Cloudflare serves our address from Paris (its own website from Delhi), so a page needs 1 to 3 seconds and some connections fail. The program itself runs in Mumbai, next to the database. Check with `https://glasswall.ugesh-official13.workers.dev/cdn-cgi/trace`: `colo=BOM` or `DEL` is good, `colo=CDG` is Paris. On 31 Dec at 00:50 it was `MRS`, Marseille. Pages then took 1.0 to 1.5 seconds. We cannot change this routing in the code. The browser now keeps the large files, and a lost download is tried twice.
- **The supervisor did not see the newest case.** The list shows 20 cases, the most time used first, and many demos without a reset had filled the first page. The order is what the specification asks for. Reset the demo before showing it.
- **"This page did not load" during a demo reset.** Found when the live checks and a reset ran at the same time. Cause and fix: decision 21. Checked with 22 page loads during a live reset, all complete.
