# Extra G: docs/DemoScript.md (3 to 5 minute demo video)

> **Record with `submission/VIDEO_PLAN.md`.** It has the exact clicks, the exact words and a way out for every risky step. This file is the outline behind it.

**Target length: 4:50, never above 5:00.** Unstop wants 3 to 5 minutes showing the working prototype and key functions. Record against the **live URL**, 1080p, mic close, no background music over speech. **Voice-over: Riya** (she must run the golden path herself once before recording, so she can explain it in her own words). **Screen driver: Ugesh or Raghvendra.** Record scene by scene, then stitch; keep two takes of scenes 4, 5 and 7.

**Before recording (15 minutes):**

1. Log out of everything. As Admin press "Real time", then "Reset the demo". Close notifications. Browser zoom 110%.
2. Prepare the voice scene (7b), because a whole call is too long for the video. On `/call` file the street light complaint once and **write down the case number and the code**. As OFF-014 take that case, write a specific remark and submit it, until the page says "The citizen decides now".
3. Record a few seconds of a real first call for 7b. Then the second call has to be recorded in one take, because the answer counts only once.

| Time | Scene | On screen | Voice-over (Riya, rewrite in your words) |
|---|---|---|---|
| 0:00 to 0:22 | **1. Hook with real numbers** | `/scoreboard`, section "Bengaluru reality check" | "In Bengaluru's public data, 93 percent of 1.3 million complaints are marked closed. Only 3 in 100 of those have a rating from the citizen. Closed is what the department says about its own work. Glass Wall makes it prove it." |
| 0:22 to 0:45 | **2. Citizen files, SLA clock starts** | Login as Asha. File a streetlight complaint. Timeline shows Filed and the SLA chip counting | "From here on, all cases and people are invented. Asha files a complaint, and the clock starts at once." |
| 0:45 to 1:05 | **3. Ownership and hand-off** | Login as OFF-014. Assign, then hand off to OFF-021 with a reason. The SLA percentage does not reset | "Every hand-off is recorded with a reason, and passing the case on does not reset the clock." |
| 1:05 to 1:40 | **4. Fake closure meets the auditor** | OFF-021 submits "Action taken. Case closed." Card shows **Invalid** or **Suspect** with reasons. Officer writes a specific remark, card shows **Genuine**, citizen is asked | "'Action taken' proves nothing, so the AI auditor sends it back. The officer now writes something specific. But even a good-looking closure is still only a claim." |
| 1:40 to 2:00 | **5. Citizen rejects** | Asha clicks "No, it is not fixed". Status Reopened, L1 Supervisor, new owner | "The light is still off, so Asha rejects it. The case reopens and moves to a supervisor by itself." |
| 2:00 to 2:27 | **6. Breach escalates automatically, with a ready e-mail** | Admin moves simulated time **+4 days**. L2 Department head appears on the case with its notice. No other button is pressed. Then `/admin`, "E-mails to the responsible offices" | "We move simulated time forward. The deadline is missed and the case escalates automatically, exactly once. A draft of an e-mail to the responsible office is ready. A person has to approve it, and this demo sends nothing." |
| 2:27 to 2:52 | **7. Public view updates, no personal data** | Logged-out window: `/case/[ref]` shows every holder and the hours held. Then `/scoreboard`, reload, the department's numbers have changed | "Anyone can see who held this case, for how long, and what they did. No name, no complaint text. And the public scoreboard has just moved." |
| 2:52 to 3:25 | **7b. The same by voice** | `/call`: a few seconds of the first call. Cut. The second call: number, code, the helpline reads the department's claim and asks. Say "No", then "Yes". The case is open again | "Not everybody fills in forms. This helpline runs in the browser. It files the case, and later it asks: is it really fixed? 'No' opens the case again and moves it up, without an account." |
| 3:25 to 3:48 | **8. Pattern view** | `/patterns`: one `CHRONIC_DELAY` flag and one `HIGH_REJECTION` flag, with the numbers and the "for human review" note | "Departments, officers and zones with chronic delays or suspicious closures are flagged for a person to review. A flag is not a verdict." |
| 3:48 to 4:08 | **9. False reports and manipulation** | Admin integrity panel: one duplicate-flood flag, one self-confirm flag, one clean case that was not flagged | "The system also watches for people gaming it: floods of duplicate complaints, or an officer confirming their own closure." |
| 4:08 to 4:40 | **10. The two metrics** | `/metrics`: "Escalation correctness" and "Closure-evidence validation", with the baseline beside them | "On our own synthetic cases, escalation was correct in 1,500 of 1,500. On the held-out closures, the free model caught 135 of 136 bad ones and doubted no honest one. A simple keyword rule finds only 41 percent. We made this data, so it shows that the mechanism works, not real-world accuracy." |
| 4:40 to 4:50 | **11. Close** | Landing page | "Closed is not resolved. Glass Wall." |

**This order follows GW-3's Must-Show Demo sentence by sentence. Do not drop scenes 2 to 10.** If you run long, cut 7b first, then shorten scenes 1 and 4. The limit is 5:00.

**One-laptop trap:** if you play both the officer and the citizen in one browser, `SELF_CONFIRM` may flag your own demo case. Use a separate browser profile for each.

**The numbers in scene 10 come from the run stored on 31 Dec with Gemma 4 26B, the model that judges on the site. Read them off `/metrics` on screen while recording. The numbers in scene 1 are on `/scoreboard`.**

**Buttons that save time (all on the live site):**

| Scene | Person | Click |
|---|---|---|
| 2 | Asha | "File a complaint", then "Streetlight" fills the form, tick both boxes, "File complaint". If it says a similar case is open, "File anyway" |
| 3 | OFF-014 | Open the case from "Unassigned", "Take this case", "Hand over to a colleague", OFF-021, reason, "Hand over" |
| 4 | OFF-021 | "Fill in a stock phrase", "Submit closure". Then "Fill in a specific remark", "Submit closure" |
| 5 | Asha | "No, it is not fixed", "The problem is still there", "It is not fixed" |
| 6 | Admin | "+4 days". Then show Asha's case page |
| 6, e-mail | Admin | `/admin`, scroll to "E-mails to the responsible offices", open the newest one, marked "Draft". If you press "Approve", it becomes "Approved, not sent" and shows three buttons: mail program, save, copy. Do not open the mail program in the video, because it may show a private address |
| 7 | logged out | "See the public page of this case" is linked on Asha's page. Copy that address |
| 7b | nobody, `/call` | "Call the Glass Wall helpline", then answer by voice. If the microphone fails: "Type instead". The buttons under the question work too |
| After | Admin | "Real time", then "Reset the demo" |

The ready-made remarks in scene 4 have saved audits, so they always work and show "served from cache". A remark in your own words is judged live in 2 to 4 seconds, as long as the free daily amount lasts (new at 05:30 IST).

**Shot rules:** never show the `.env`, keys, or Supabase dashboard; no personal browser tabs; no real names; keep the admin time-machine frame visible so nobody thinks time is real; if the auditor shows "served from cache," leave it visible.

**Words to avoid:** "live phone line" or "call this number" (the call runs in the browser), "we send e-mails to the city" or "the e-mail was sent" (we send none), "nobody asks the citizen today" (the city has proposed it for Sahaaya 3.0, see `docs/MARKET_GAP.md`), "voice is our new idea" (Sahaaya 3.0 plans it too), "it speaks Hindi" (no native speaker has checked the Hindi, so record the call in English).

**Backup plan:** if the live auditor fails mid-take, use the ready-made remarks and say "cached result" in the voice-over. If the voice fails, play the call in `/admin`, "Simulate a call", and say that it is simulated.

---

