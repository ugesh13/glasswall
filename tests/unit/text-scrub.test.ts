import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type AuditInput, auditPayload } from "@/lib/auditor/input";
import { precheck } from "@/lib/auditor/prechecks";
import { AuditSchema, isConsistent } from "@/lib/auditor/schema";
import { containsPII, scrubPII } from "@/lib/scrub";
import { remarkKey, similarity } from "@/lib/text";

describe("scrubPII", () => {
  it.each([
    ["10-digit mobile", "call 9876543210 now", "call [phone removed] now"],
    ["+91 with a space", "call +91 98765 43210", "call [phone removed]"],
    ["leading zero", "09876543210", "[phone removed]"],
    ["email", "write to a.b+c@example.co.in please", "write to [email removed] please"],
    ["Aadhaar-like with spaces", "id 1234 5678 9012.", "id [ID removed]."],
    ["PAN-like", "PAN ABCDE1234F", "PAN [ID removed]"],
    ["long account number", "account 00112233445566", "account [number removed]"],
    // The next ones were missed until 31 Dec 2026 (docs/BUGS-31DEC.md).
    ["mobile in groups of 3, 3 and 4", "call 987-654-3210 now", "call [phone removed] now"],
    ["mobile in groups of 2, 4 and 4", "98 7654 3210", "[phone removed]"],
    ["mobile with points", "9876.543.210", "[phone removed]"],
    ["mobile with 0091", "0091 98765 43210", "[phone removed]"],
    ["mobile in Devanagari digits", "मेरा नंबर ९८७६५ ४३२१० है", "मेरा नंबर [phone removed] है"],
    ["mobile in Kannada digits", "೯೮೭೬೫೪೩೨೧೦", "[phone removed]"],
    ["landline of Bengaluru", "call 080-2266 0000 or 080 22660000", "call [phone removed] or [phone removed]"],
    ["landline of another town", "0821-2423456", "[phone removed]"],
    ["UPI ID", "pay ramesh.k@okaxis today", "pay [payment ID removed] today"],
    ["UPI ID that is a phone number", "9876543210@ybl", "[payment ID removed]"],
    ["voter ID", "EPIC ABC1234567", "EPIC [ID removed]"],
    ["passport", "passport J8369854", "passport [ID removed]"],
    ["16 digits in groups", "card 4111 1111 1111 1111 used", "card [ID removed] used"],
    ["vehicle", "hit by KA 01 AB 1234 and ka05mh4321", "hit by [vehicle removed] and [vehicle removed]"],
  ])("removes %s", (_n, input, output) => expect(scrubPII(input)).toBe(output));
  it.each(["Replaced lamp on pole 4521, Zone C", "Job card SL-4521 on 12 Mar at 14:10", "GW/2026/ROA/001501", "Rs 12500 credited on 03/11/2026",
    "Pole 7521 12 2026", "on 08-12-2026 14:10 and 09.12.2026 1410", "tested 30/12/2026, 19:10, lamp 90 W, 6500 K", "Job card JC-2026-004521", "helpline 1533 or 1800 425 1234", "ward 80 and lanes 7, 8, 9, 10, 11", "Payment order 7734, Rs 98,76,543", "meet at 6 30 pm", "job JC-013040867, form A013040867"])(
    "leaves ordinary numbers alone: %s", (t) => expect(containsPII(t)).toBe(false));
});

describe("what the model gets to see", () => {
  const input: AuditInput = { department: "Roads", category: "Pothole", title: "Call me: 98765 43210", description: "I am at ramesh@okaxis, KA 01 AB 1234 was damaged. Case GW/2026/ROA/001501.", zone: "East", priority: "normal", filedToClosureHours: 5, slaHours: 120, handoffCount: 0, attempt: 1, remark: "Spoke to the citizen on 080-2266 0000 and filled the hole at pole 4521.", evidenceType: "none", evidenceNote: "photo sent to a.b@example.com" };
  it("contains no phone number, address or ID that somebody typed", () => {
    const { case: c } = auditPayload(input);
    expect(containsPII(JSON.stringify(c))).toBe(false);
    expect(c.closure.remark).toBe("Spoke to the citizen on [phone removed] and filled the hole at pole 4521.");
    expect(c.closure.evidence_note).toBe("photo sent to [email removed]");
    expect(c.title).toBe("Call me: [phone removed]");
  });
  it("is unchanged for every text of the demo and of the frozen test set, so the stored results still count", () => {
    const files = ["data/synth/cases-dev.json", "data/synth/cases-test.json", ...readdirSync("data/remarks").map((f) => `data/remarks/${f}`)];
    const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/;
    let seen = 0;
    const walk = (value: unknown): void => {
      if (typeof value === "string") { if (UUID.test(value)) return; seen += 1; expect(scrubPII(value)).toBe(value); } else if (value && typeof value === "object") Object.values(value).forEach(walk);
    };
    for (const f of files) walk(JSON.parse(readFileSync(f, "utf8")));
    expect(seen).toBeGreaterThan(5000);
  });
});

describe("text similarity", () => {
  it("masks digits in the remark key", () => expect(remarkKey("Pole 12, fixed!")).toBe(remarkKey("pole 4521 fixed")));
  it("scores copies high and different texts low", () => {
    const a = "The street light outside lane seven has been off for two weeks and it is unsafe at night";
    expect(similarity(a, `${a} please`)).toBeGreaterThan(0.8);
    expect(similarity(a, "My pension for November has not been credited to my account")).toBeLessThan(0.1);
  });
});

describe("auditor pre-checks", () => {
  it("rejects a remark under 20 characters", () => expect(precheck("Done.", [])).toMatchObject({ verdict: "invalid", reason_codes: ["VAGUE_ACTION"] }));
  it("rejects a word-for-word copy, ignoring case and punctuation", () =>
    expect(precheck("Action taken. Case closed.", ["ACTION TAKEN - case closed"])).toMatchObject({ verdict: "invalid", reason_codes: ["BOILERPLATE"] }));
  it("passes a new, long enough remark to the model", () => expect(precheck("Replaced lamp on pole SL-4521", ["Action taken. Case closed."])).toBeNull());
});

describe("auditor output", () => {
  const good = { verdict: "genuine", score: 90, reason_codes: ["SPECIFIC_ACTION", "EVIDENCE_FITS"], rationale: "Names the pole and the test." };
  it("accepts a valid answer", () => expect(isConsistent(AuditSchema.parse(good))).toBe(true));
  it.each([
    ["verdict outside the list", { ...good, verdict: "resolved" }],
    ["score 101", { ...good, score: 101 }],
    ["extra keys", { ...good, resolved: true }],
    ["five codes", { ...good, reason_codes: ["SPECIFIC_ACTION", "EVIDENCE_FITS", "NO_EVIDENCE", "BOILERPLATE", "WRONG_ISSUE"] }],
    ["rationale over 280 characters", { ...good, rationale: "x".repeat(281) }],
  ])("rejects %s", (_n, bad) => expect(AuditSchema.safeParse(bad).success).toBe(false));
  it.each([
    ["genuine without SPECIFIC_ACTION", { ...good, reason_codes: ["EVIDENCE_FITS"] }],
    ["genuine with a low score", { ...good, score: 40 }],
    ["suspect with only positive codes", { ...good, verdict: "suspect", score: 40 }],
  ])("treats %s as no answer", (_n, bad) => expect(isConsistent(AuditSchema.parse(bad))).toBe(false));
});
