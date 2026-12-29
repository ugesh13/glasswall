import { describe, expect, it } from "vitest";
import { HOUR } from "@/lib/clock";
import { elapsedMs, reachesAt, slaState, type SlaClock } from "@/lib/sla";

const T0 = Date.UTC(2026, 0, 1);
const clock = (over: Partial<SlaClock> = {}): SlaClock => ({
  slaHours: 120, reopenCount: 0, slaStartedAt: T0, pausedAt: null, pausedTotalSeconds: 0, slaStoppedAt: null, ...over,
});

describe("SLA clock", () => {
  it.each([
    ["running 50%", clock(), 60, 50, false, "ok"],
    ["just under 70% is still ok", clock(), 83.88, 69.9, false, "ok"],
    ["70% turns amber", clock(), 84, 70, false, "warn"],
    ["99.9% is not a breach", clock(), 119.88, 99.9, false, "warn"],
    ["breach at exactly 100%", clock(), 120, 100, true, "breach"],
    ["urgent 48 h breaches at 48 h", clock({ slaHours: 48 }), 48, 100, true, "breach"],
    ["reopen starts a 50% clock", clock({ reopenCount: 1 }), 60, 100, true, "breach"],
    ["a second reopen is still 50% of the original", clock({ reopenCount: 2 }), 30, 50, false, "ok"],
  ])("%s", (_name, c, hours, percent, breached, tone) => {
    const s = slaState(c, T0 + hours * HOUR);
    expect(s.percent).toBeCloseTo(percent, 5);
    expect(s.breached).toBe(breached);
    expect(s.tone).toBe(tone);
  });

  it("excludes an open pause", () => {
    const c = clock({ pausedAt: T0 + 10 * HOUR });
    expect(elapsedMs(c, T0 + 500 * HOUR)).toBe(10 * HOUR);
    expect(slaState(c, T0 + 500 * HOUR)).toMatchObject({ paused: true, breached: false, tone: "paused" });
  });

  it("adds up correctly after a resume", () => {
    expect(elapsedMs(clock({ pausedTotalSeconds: 24 * 3600 }), T0 + 100 * HOUR)).toBe(76 * HOUR);
  });

  it("stops while the citizen decides", () => {
    const c = clock({ slaStoppedAt: T0 + 40 * HOUR });
    expect(elapsedMs(c, T0 + 1000 * HOUR)).toBe(40 * HOUR);
    expect(slaState(c, T0 + 1000 * HOUR).stopped).toBe(true);
  });

  it("does not depend on who holds the case: there is no owner in the clock", () => {
    expect(Object.keys(clock())).not.toContain("ownerId");
  });

  it("knows when a level will be reached, including pauses", () => {
    expect(reachesAt(clock({ pausedTotalSeconds: 3600 }), 1.5)).toBe(T0 + 181 * HOUR);
  });
});
