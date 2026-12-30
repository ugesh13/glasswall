# Live links

**For:** the judges. The site is https://glasswall.ugesh-official13.workers.dev. Everything opens without an account, except the areas behind the login. All cases and people are synthetic.

| What you see | Address | What to look for |
|---|---|---|
| Home | https://glasswall.ugesh-official13.workers.dev/ | The idea in seven pictures. Scroll, or read on |
| Scoreboard | https://glasswall.ugesh-official13.workers.dev/scoreboard | "Closed by departments" against "Proven resolved" for eight synthetic departments. Below it, the real numbers of BBMP |
| One department | https://glasswall.ugesh-official13.workers.dev/scoreboard/ROA | Weeks, flags and all cases of one department |
| One case, as the public sees it | https://glasswall.ugesh-official13.workers.dev/case/GW-2026-ROA-000001 | Who held the case and for how long. No name, no text of the citizen |
| Patterns | https://glasswall.ugesh-official13.workers.dev/patterns | Chronic delays, repeated phrases, silent closures |
| Metrics | https://glasswall.ugesh-official13.workers.dev/metrics | Every stored test run of the auditor, with a simple rule next to it |
| Helpline by voice | https://glasswall.ugesh-official13.workers.dev/call | File a complaint by speaking or typing, in Chrome or Edge. Then "Answer about a case" |
| Test your microphone first | https://glasswall.ugesh-official13.workers.dev/call/check | Four checks of your browser |
| Log in | https://glasswall.ugesh-official13.workers.dev/login | One button per demo person. No password |
| How it works | https://glasswall.ugesh-official13.workers.dev/how-it-works | The rules and the limits |
| Where the data comes from | https://glasswall.ugesh-official13.workers.dev/data-disclosure | What is synthetic and what is real |
| State of the service | https://glasswall.ugesh-official13.workers.dev/api/health | Database, time of the last deadline check (UTC), number of cases, warnings |

## The whole story in five minutes

1. **`/login`, "Asha"** (citizen). "File a complaint", the example "Streetlight", accept the two notices, "File complaint". Note the case number.
2. **`/login`, "OFF-014"** (officer). Open the case, "Take this case", "Fill in a stock phrase", "Submit closure". The audit returns it. Then "Fill in a specific remark", "Submit closure". Now the citizen has to decide.
3. **`/login`, "Asha"** again. Open the case, "No, it is not fixed". The case is open again and one level higher.
4. **`/login`, "SUP-02"** (supervisor). The case is under "Escalations", with a ready e-mail to the office. "Approve" keeps it on the site: no mail service is connected.
5. **`/case/<number>`** without a login, with `-` instead of `/` in the number: the public view of the same case.

If somebody tried the site before you, the numbers differ a little. The admin person can put the demo back with "Reset the demo".

