import { describe, expect, it } from "vitest";
import { confusion, median, rate, ruleBaseline, scores } from "../../scripts/lib/metrics";

describe("evaluation arithmetic", () => {
  it("gives the known Wilson interval for 8 of 10", () => {
    const r = rate(8, 10);
    expect(r.value).toBe(0.8);
    expect(r.ci95![0]).toBeCloseTo(0.4902, 3);
    expect(r.ci95![1]).toBeCloseTo(0.9433, 3);
  });
  it("never claims certainty for a perfect score, and has no value without cases", () => {
    expect(rate(20, 20).ci95![0]).toBeCloseTo(0.8389, 3);
    expect(rate(0, 0)).toEqual({ value: null, ci95: null, hits: 0, n: 0 });
  });
  it("counts flagged fakes as true positives", () => {
    const c = confusion([{ fake: true, flagged: true }, { fake: true, flagged: true }, { fake: true, flagged: false }, { fake: false, flagged: true }, { fake: false, flagged: false }]);
    expect(c).toEqual({ tp: 2, fp: 1, tn: 1, fn: 1 });
    expect(scores(c)).toMatchObject({ precision: { value: 0.6667 }, recall: { value: 0.6667 }, f1: 0.6667 });
  });
  it("applies the simple rule: short, or an empty phrase without a number", () => {
    expect(ruleBaseline("Bulb replaced, pole 4521, tested")).toBe(true); // short, although honest
    expect(ruleBaseline("The matter was looked into and action taken by the wing concerned.")).toBe(true);
    expect(ruleBaseline("Lamp driver on pole 4521 was replaced on 3 Dec and the case is closed.")).toBe(false);
  });
  it("finds the median", () => { expect([median([3, 1, 2]), median([4, 1, 2, 3]), median([])]).toEqual([2, 2.5, null]); });
});
