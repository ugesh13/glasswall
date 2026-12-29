import { describe, expect, it } from "vitest";
import { holderBars, stretches } from "@/lib/custody";
import { HOUR } from "@/lib/clock";

const at = (type: string, h: number) => ({ type, at: h * HOUR });

describe("stretches", () => {
  it("counts time with the citizen apart from time with the department", () => {
    expect(stretches([at("filed", 0), at("assigned", 2), at("info_requested", 10), at("info_received", 15), at("closure_submitted", 20), at("audit_completed", 20), at("verified_confirm", 30)], 99 * HOUR)).toEqual([
      { phase: "in_time", from: 0, until: 10 * HOUR }, { phase: "with_citizen", from: 10 * HOUR, until: 15 * HOUR },
      { phase: "in_time", from: 15 * HOUR, until: 20 * HOUR }, { phase: "with_citizen", from: 20 * HOUR, until: 30 * HOUR },
    ]);
  });
  it("keeps a returned closure with the department", () => {
    expect(stretches([at("filed", 0), at("audit_completed", 5), at("closure_returned", 5)], 9 * HOUR)).toEqual([{ phase: "in_time", from: 0, until: 9 * HOUR }]);
  });
  it("turns late at the missed deadline and starts fresh after a rejection", () => {
    const reject = { type: "escalated", at: 20 * HOUR + 1 };
    expect(stretches([at("filed", 0), at("escalated", 10), at("audit_completed", 12), at("verified_reject", 20), reject, at("escalated", 30)], 40 * HOUR).map((s) => [s.phase, s.from / HOUR, s.until / HOUR])).toEqual([
      ["in_time", 0, 10], ["late", 10, 12], ["with_citizen", 12, 20], ["in_time", 20, 30], ["late", 30, 40],
    ]);
  });
});

describe("holderBars", () => {
  it("shows the wait before anyone was assigned, and shares that add up", () => {
    const bars = holderBars([{ holder: "OFF-014", kind: "assign", from: 5 * HOUR, until: 15 * HOUR, hours: 10 }, { holder: "SUP-02", kind: "escalation", from: 15 * HOUR, until: null, hours: 10 }],
      [at("filed", 0), at("assigned", 5), at("escalated", 15)], 0, 25 * HOUR);
    expect(bars.map((b) => [b.holder, Math.round(b.share * 100), b.pieces.map((p) => p.phase)])).toEqual([[null, 20, ["in_time"]], ["OFF-014", 40, ["in_time"]], ["SUP-02", 40, ["late"]]]);
    expect(bars.reduce((n, b) => n + b.share, 0)).toBeCloseTo(1);
  });
  it("ends the bar when the case ended", () => {
    const [bar] = holderBars([{ holder: "OFF-1", kind: "assign", from: 0, until: null, hours: 8 }], [at("filed", 0), at("audit_completed", 4), at("verified_confirm", 8)], 0, 500 * HOUR);
    expect(bar?.until).toBe(8 * HOUR);
    expect(bar?.pieces.map((p) => p.share)).toEqual([0.5, 0.5]);
  });
});
