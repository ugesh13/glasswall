# Video plan: 4 minutes 40 seconds

**For:** Riya (voice) and whoever records the screen. **Limit of the organisers:** 3 to 5 minutes. **Goal:** every row of `docs/MUST_SHOW.md`, on the live site.

Live site: https://glasswall.ugesh-official13.workers.dev

---

## 1. Before you record

| ☐ | Do this | Why |
|---|---|---|
| ☐ | Admin on `/admin`: press **"Real time"** if it is active, then **"Reset the demo"** and type `RESET`. Once | 1,500 clean cases. A reset also deletes what others typed |
| ☐ | `/api/health` shows `"warnings":[]` and `"clockAheadHours":0` | The site is in order |
| ☐ | Chrome, window 1440 px wide, zoom 110%, light mode, no bookmarks bar | Everything is readable |
| ☐ | Notifications off on the computer, WhatsApp and mail closed | Nothing private on screen |
| ☐ | **Four windows:** (A) Chrome profile 1: Asha. (B) Chrome profile 2: officers. (C) Chrome profile 3: Admin. (D) incognito: nobody logged in | With one browser for officer and citizen, the system flags your own demo as "confirmed from the officer's device" |
| ☐ | Prepare scene 8 (the second call), see section 3 | A whole call is too long for the video |
| ☐ | Try the microphone on `/call/check` | You know in advance whether you speak or type |
| ☐ | Read the numbers of scene 11 on `/metrics` and of scene 1 on `/scoreboard` | They must match the words below |

Do not show: `.env` files, keys, the Supabase or Cloudflare dashboard, private tabs, a mail program.

---

## 2. The shots

Speak at a normal speed. The words below are about 430 words, so there is time to breathe and to wait for the page. Say them in your own way, but **do not change a number and do not leave out "synthetic" or "draft"**.

| Time | Scene and must-show row | Exact clicks | Exact words |
|---|---|---|---|
| 0:00 to 0:22 | **1. The problem** (extra D) | Window D: `/scoreboard`, scroll to "Bengaluru reality check". Rest the pointer on 93.4% and 3.3% | "This is real public data from Bengaluru. 93 percent of 1.3 million complaints are marked closed. Only 3 in 100 of those have a rating from the citizen. Closed is what the department says about its own work. Glass Wall makes it prove it." |
| 0:22 to 0:44 | **2. A citizen files, the clock starts** (rows 1 and 2) | Window A, Asha: "File a complaint", then **"Streetlight"** fills the form. Type "Indiranagar" as the ward. Tick both boxes, **"File complaint"**. If it says a similar case is open: "File anyway". Rest on the time chip ("% used, … left") | "From here on, all cases and people are synthetic. Asha reports a dead street light. The moment she files it, the clock starts, and she sees which office is responsible." |
| 0:44 to 1:04 | **3. Owner and hand-off** (row 3) | Window B, OFF-014: open the case under "Unassigned", **"Take this case"**. "Hand over to a colleague", OFF-021, type a reason, **"Hand over"** | "An officer takes the case and hands it to a colleague. That needs a reason, and it does not reset the clock. Everybody can see who holds the case now." |
| 1:04 to 1:40 | **4. The fake closure** (rows 5 and 9) | Window B, log in as OFF-021, open the case. **"Fill in a stock phrase"**, **"Submit closure"**. Wait for "The audit returned your closure". Then **"Fill in a specific remark"**, **"Submit closure"**. Wait for "Genuine" and "The citizen decides now" | "'Action taken, case closed.' That proves nothing, so the AI auditor sends it back and says why. Now the officer writes what was done, where and when. The auditor lets it through. But it only reads text. It cannot see the street. So a good closure is still only a claim." |
| 1:40 to 2:00 | **5. The citizen says no** (row 5) | Window A: reload. **"No, it is not fixed"**, "The problem is still there", **"It is not fixed"**. Rest on "L1 Supervisor" | "Now Asha decides. The light is still off, so she says no. The case opens again and goes to a supervisor by itself." |
| 2:00 to 2:28 | **6. The deadline passes** (row 4, extra C) | Window C, Admin: **"+4 days"**. Then window A: reload Asha's case, show the next level and "Read the notice". Back to window C, "E-mails to the responsible offices", open the newest one: **"Read the e-mail"**, **"Approve"**. Rest on "Approved, not sent" and the three buttons | "We move the demo clock four days ahead. The deadline is missed, and the case moves up without another click. A draft of an e-mail to the responsible office is ready. A person approves it. This demo sends nothing. That person can copy it or save it." |
| 2:28 to 2:50 | **7. What the public sees** (row 6) | Window D: the public page of the case (`/case/…`). Rest on "Everyone who held this case". Then `/scoreboard`, reload, the row "Roads" | "Anybody can open this page without a login: who held the case, for how long, and what they did. No name, no text of the complaint. And the scoreboard has moved." |
| 2:50 to 3:20 | **8. The same by phone call** (extras A and B) | Window D: `/call`, **"Call the Glass Wall helpline"**, "Yes", "Answer about a case", the prepared number, the prepared code. The helpline reads the claim and asks "Is it really fixed?". **"No"**, then **"Yes"** | "Not everybody fills in forms. This helpline runs in the browser. It can take a complaint, and in a second call it asks: is it really fixed? The caller says no. The case is open again and moves up, without an account." |
| 3:20 to 3:44 | **9. Patterns** (row 7) | Window D: `/patterns`. Rest on one "Chronic delay" and one "Closures often rejected" flag and on the note below | "Here the system flags departments and officers with chronic delays or many rejected closures. Each flag shows its numbers and says: this is a reason to look, not a verdict. A person reviews it." |
| 3:44 to 4:02 | **10. False reports** (row 10) | Window C: `/admin`, "False reports and manipulation". Rest on "Flood of duplicates" and on "Looked at, and not flagged" | "People can cheat too. The system finds floods of copied complaints and officers who confirm their own work. This one looked strange, but was harmless, so it was left alone." |
| 4:02 to 4:32 | **11. The two measurements** (rows 8 and 9) | Window D: `/metrics`. "Escalation correctness", then "Closure-evidence validation" with the simple rule beside it. Scroll to "About this run", so that the run number `9fe3b6bf…` is visible | "We measured both on synthetic cases. The escalation level was right in 1,500 of 1,500. On closures it had never seen, the auditor caught 135 of 136 bad ones and doubted none of 144 honest ones. A simple keyword rule finds 56. We made this data, so it shows that the mechanism works. It is not real-world accuracy." |
| 4:32 to 4:40 | **12. The end** | Window D: the home page | "Closed is not resolved. Glass Wall." |

**Too long?** Cut scene 8 first, then shorten scene 1. Scenes 2 to 7 and 9 to 11 are required.

---

## 3. Prepare the second call (scene 8)

1. Window D, `/call`: "Call the Glass Wall helpline", "Yes", "Report a problem". Say or type: *"The street light on pole 77 near the park gate in Hebbal has been off for two weeks."* Answer the questions.
2. **Write down the case number and the six-digit code.** The code is shown only once.
3. Window B, OFF-014: find the case under "Unassigned" ("Reported by phone"), "Take this case", "Fill in a specific remark", "Submit closure". It must say "The citizen decides now".
4. Record scene 8 in **one take**. The answer counts only once. For a second take, repeat steps 1 to 3.

Do this **after** the reset, because the reset deletes it.

---

## 4. When something goes wrong

| Risk | What to do | What to say |
|---|---|---|
| The microphone does not work | Press **"Type instead"** and use the answer buttons. Everything works the same | "You can speak or type" |
| The voice recognition misunderstands | Use the buttons under the question | nothing |
| The call page fails completely | Window C, `/admin`, **"Simulate a call"** | "This call is simulated" |
| The audit says "unavailable" (free amount used up, or the model is slow) | Use the two ready-made remarks of scene 4. Their audits are saved and always work. "Served from cache" stays visible | nothing, or "a saved result" |
| "Too many requests" | Wait one minute. Ten logins a minute are allowed for each network | cut |
| The case does not appear in the supervisor's list | Reset the demo. The list starts with the oldest cases | cut |
| The page is slow | Record on a phone hotspot of another provider, and cut the waiting time | cut |
| Somebody else resets the demo while you record | Start again at scene 2. Record early in the morning or late in the evening | cut |

---

## 5. Where the numbers come from

| Number | Source | Checked |
|---|---|---|
| 93.4%, 3.3%, 1,315,533 | `/scoreboard`, `docs/CLAIMS.md`, part 1 | 31 Dec, counted twice |
| 1,500 of 1,500 | `/metrics`, run `9fe3b6bf` | 31 Dec, scored again |
| 135 of 136, 0 of 144, simple rule 56 of 136 | `/metrics`, run `9fe3b6bf` | 31 Dec, scored again |

**Words to avoid:** "live phone line", "call this number", "we send e-mails to the city", "95% accurate", "real complaints" for the demo cases, "nobody asks the citizen today", "voice is our new idea", "it speaks Hindi".

---

## 6. After recording

1. Length between 3:00 and 5:00, sound clear, no private tab visible.
2. Upload it (YouTube "unlisted" or as the form asks). Open the link in an **incognito window** and on a phone. It must play without a login.
3. Admin: "Real time", then "Reset the demo".
4. Put the link into the Unstop form and into `README.md`.
