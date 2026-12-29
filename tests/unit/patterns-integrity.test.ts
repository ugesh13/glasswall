import { describe, expect, it } from "vitest";
import { HOUR, MINUTE } from "@/lib/clock";
import { detectBurstRejection, detectDuplicateFlood, detectSelfConfirm, detectTemplateText } from "@/lib/integrity";
import { computePatternFlags, largestBurst, percentile, type ScopeStats } from "@/lib/patterns";

const stats = (o: Partial<ScopeStats>): ScopeStats => ({
  scope: "department", departmentId: "d", officerPseudonym: null, zone: null, cases: 100, breached: 10, medianHours: 50,
  closures: 90, rejected: 5, overrides: 2, repeatedRemarks: 3, closedCases: 90, closedUnverified: 20, largestBurst: 1, ...o,
});
const peers = Array.from({ length: 7 }, (_, i) => stats({ departmentId: `p${i}`, rejected: 4 + (i % 3) }));
const medians = { department: 50, officer: 30, zone: 50 };
const kinds = (s: ScopeStats) => computePatternFlags([...peers, s], medians).filter((f) => f.departmentId === s.departmentId).map((f) => f.kind);

describe("pattern flags", () => {
  it.each([
    ["a punctual department gets nothing", stats({}), []],
    ["breach rate above 40%", stats({ breached: 41 }), ["CHRONIC_DELAY"]],
    ["exactly 40% is not above", stats({ breached: 40 }), []],
    ["median 1.5 times the norm", stats({ medianHours: 76 }), ["CHRONIC_DELAY"]],
    ["unusually many rejections", stats({ rejected: 30 }), ["HIGH_REJECTION"]],
    ["40% copied remarks", stats({ repeatedRemarks: 36 }), ["BOILERPLATE_CLOSURES"]],
    ["heavy overrides", stats({ overrides: 30 }), ["OVERRIDE_HEAVY"]],
    ["closes then goes silent", stats({ closedUnverified: 60 }), ["CLOSE_THEN_SILENCE"]],
    ["fewer than 15 cases is never flagged", stats({ cases: 5, breached: 5, closures: 5, rejected: 5, repeatedRemarks: 5, closedCases: 5, closedUnverified: 5 }), []],
  ])("%s", (_n, s, expected) => expect(kinds(s)).toEqual(expected));

  it("does not flag the best of a good group for rejections", () => {
    const good = Array.from({ length: 8 }, (_, i) => stats({ departmentId: `g${i}`, rejected: i }));
    expect(computePatternFlags(good, medians)).toEqual([]);
  });
  it("finds a burst of short closures and ignores long ones", () => {
    const run = (length: number) => largestBurst(Array.from({ length: 9 }, (_, i) => ({ at: i * MINUTE, length })));
    expect(run(30)).toBe(9);
    expect(run(200)).toBe(0);
  });
  it("matches percentile_cont", () => expect(percentile([1, 2, 3, 4], 0.9)).toBeCloseTo(3.7));
});

const text = "The street light outside my lane has been off for two weeks and the road is unsafe at night";
describe("integrity detectors", () => {
  const filed = (n: number, gap: number, citizen = "c", t = (_: number) => text) =>
    Array.from({ length: n }, (_, i) => ({ id: `${citizen}${i}`, citizenId: citizen, departmentId: "d", text: t(i), filedAt: i * gap }));
  it("flags a duplicate flood once", () => {
    const flags = detectDuplicateFlood(filed(12, HOUR));
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({ kind: "DUPLICATE_FLOOD", subjectId: "c", score: 12 });
  });
  it.each([
    ["three honest complaints in a day", filed(3, HOUR)],
    ["the same text spread over weeks", filed(6, 100 * HOUR)],
    ["six different complaints in a day", filed(6, HOUR, "c", (i) => ["water pipe leaking near gate", "pension not credited this month", "bus late every single morning", "garbage heap by school wall", "parcel lost since last friday", "loan statement shows wrong total"][i] ?? "")],
  ])("does not flag %s", (_n, rows) => expect(detectDuplicateFlood(rows)).toEqual([]));

  const rejects = (n: number, gap: number) => Array.from({ length: n }, (_, i) => ({ complaintId: `x${i}`, citizenId: "c", at: i * gap }));
  it("flags 8 rejections in 30 minutes", () => expect(detectBurstRejection(rejects(8, 4 * MINUTE))).toHaveLength(1));
  it("does not flag 8 rejections over a day", () => expect(detectBurstRejection(rejects(8, 3 * HOUR))).toEqual([]));

  const confirm = (confirmDevice: string | null, closureDevice: string | null) => detectSelfConfirm([{ complaintId: "x", confirmDevice, closureDevice, closedAt: 0, confirmedAt: 45_000 }]);
  it("flags a confirm from the closing device", () => expect(confirm("a", "a")).toMatchObject([{ kind: "SELF_CONFIRM", score: 45 }]));
  it("ignores different or missing devices", () => expect([...confirm("a", "b"), ...confirm(null, null)]).toEqual([]));

  it("flags template text from many citizens, not from few", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, citizenId: `c${i % 12}`, departmentId: "d", text, filedAt: i * HOUR }));
    expect(detectTemplateText(many)).toHaveLength(1);
    expect(detectTemplateText(many.map((m, i) => ({ ...m, citizenId: `c${i % 5}` })))).toEqual([]);
  });
});
