# Extra H: docs/JudgeQA.md (cheat sheet; Riya reads this twice)

**Rule for every answer:** answer in one sentence, then give the evidence or the honest limit. Never claim a number from memory.

1. **What is new here compared with CPGRAMS or city apps that already let citizens rate and reopen?** The state model. "Resolved" is not a field a department can set. A closure becomes proven only through the citizen, with an audit before it reaches them, auto-escalation on rejection, and a public proof-gap. We are not claiming a rating button.
2. **Why do you need AI? Could rules do this?** Rules catch the lazy cases (we ship that baseline and show it). The AI is for fluent but empty closures that rules miss. Our eval compares them; if the AI did not beat the baseline we would say so. *(Read `/metrics` before answering.)*
3. **Who adopts this? A department that is exposed will not.** Honest: not the department first. Entry paths are oversight bodies (a grievance appellate authority, a state IT department, an audit unit) that already have a mandate to check closures and want a cheaper way to do it, and a read-only adapter that needs no department consent. This is a roadmap argument, not a proven one.
4. **Is the data real? Where does it come from?** No. It is 100% synthetic, made by our own generator with a fixed seed, imitating CPGRAMS-style fields. GW-3 itself asks for synthetic CPGRAMS-style records, and the organisers confirmed on 29 Dec that no dataset would be provided. Source, method, assumptions and limitations are in `docs/DATA.md`, and every public page is labelled.
5. **Then are your precision and recall meaningful?** They show the mechanism on a held-out set we froze before the final prompt run, against a baseline, with hard adversarial cases. They are not real-world accuracy and we do not claim they are. The generator also sets the positive share, which affects precision.
6. **What if the AI is wrong and flags an honest officer?** The false-positive rate on genuine closures is reported on `/metrics`. A flag only returns the closure to the officer, who can add evidence or override with a written justification. Nothing is punitive, and the citizen decides.
7. **What if the AI says "genuine" for a fake closure?** That is why it is advisory. The citizen can still reject, and it is the citizen's confirmation, not the AI's verdict, that creates "proven."
8. **What if citizens never respond?** The case becomes `closed_unverified` after 7 days, which is not counted as proven. We show that gap; it is the point.
9. **Can people game it? False complaints, officers confirming their own work, bots?** The integrity panel flags duplicate floods and officers confirming their own closures, with seeded tests. *(Mention burst rejection and template text only if they were built.)* They are heuristics. A determined attacker with many identities would evade them; real identity checks and human review are roadmap items we did not build.
10. **Prompt injection?** Case text is untrusted. The prompt says to ignore instructions in it, output is constrained to a JSON schema and validated, and we measure the flip rate on 20 injection cases. We do not claim immunity.
11. **How does the SLA clock work with hand-offs?** It never resets on a hand-off. It pauses only when the officer asks the citizen for information, with a reason. A reopen starts a clock at half the original SLA.
12. **Privacy: what about real citizens' data?** Real deployment would need DPDP-grade consent, retention and a Data Protection Officer process. In the prototype there is no real personal data, a privacy notice, consent log, retention rule, and a PII scrubber for public text. Public views expose no free text from citizens.
13. **What stops officers being publicly shamed unfairly?** Officers appear only as pseudonyms, flags need at least 15 closures, and each flag says it is a reason to look, not a finding.
14. **Scalability?** Postgres with indexed aggregate views handles this scale; the auditor is stateless and cached; the sweep is idempotent. We did not load-test beyond the synthetic 1,500 cases and will not claim more.
15. **Cost per audit?** From the stored run: [tokens and USD per 1,000 audits, read from `/metrics`; price in Anthropic's reference dated 10 Dec was $2 per million input and $10 per million output tokens].
16. **What did you cut?** Ward map, SMS, photo-compare AI, mobile app, real OTP, multilingual UI, real data. Photo-compare is the most valuable and the riskiest; it needs real images and a verification pipeline.
17. **Did AI write your code?** Yes, with Claude Code under human direction and review, and we say so in the README. The design decisions (resolved-state contract, escalation policy, eval design) are ours.
18. **What would you build in the next 30 days?** A read-only adapter for one portal's export format, real identity (OTP/DigiLocker) behind a flag, Hindi and Kannada UI, a pilot with an oversight body, and a real-data validation study with consent.
19. **Biggest weakness?** The metrics are self-graded and the incentive problem is unsolved. We chose to say both out loud.
20. **Why Glass Wall?** The problem statement asked us to make "resolved" something the system must prove. That sentence became our data model.

---

