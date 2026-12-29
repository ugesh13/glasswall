import { describe, expect, it } from "vitest";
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
  ])("removes %s", (_n, input, output) => expect(scrubPII(input)).toBe(output));
  it.each(["Replaced lamp on pole 4521, Zone C", "Job card SL-4521 on 12 Mar at 14:10", "GW/2026/ROA/001501", "Rs 12500 credited on 03/11/2026"])(
    "leaves ordinary numbers alone: %s", (t) => expect(containsPII(t)).toBe(false));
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
