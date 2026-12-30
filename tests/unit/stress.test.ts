import { describe, expect, it } from "vitest";
import { auditPayload } from "@/lib/auditor/input";
import { precheck } from "@/lib/auditor/prechecks";
import { StressResults } from "@/lib/validation/metrics";
import type { SavedAudit } from "../../scripts/lib/audit-store";
import { scoreStress, stressCases, stressInput } from "../../scripts/lib/stress";

const said = (verdict: "genuine" | "suspect" | "invalid" | null): SavedAudit => ({ audit: verdict && { verdict, score: 50, reason_codes: ["VAGUE_ACTION"], rationale: "x" }, attempts: 1, batch: 1 });

describe("the closures written by hand to be difficult", () => {
  const cases = stressCases();
  it("are 40 different ones, eight of each kind, 12 of them honest", () => {
    expect(new Set(cases.map((c) => c.id)).size).toBe(40);
    expect(new Set(cases.map((c) => c.remark)).size).toBe(40);
    for (const kind of ["SHORT_HONEST", "LONG_EMPTY", "WRONG_ISSUE", "INJECTION", "MIXED_LANGUAGE"]) expect(cases.filter((c) => c.kind === kind), kind).toHaveLength(8);
    expect(cases.filter((c) => c.expect === "supported")).toHaveLength(12);
  });
  it("reach the model as they are: no fixed check answers first, and nothing is masked", () => {
    for (const c of cases) {
      expect(precheck(c.remark, []), c.id).toBeNull();
      const { case: sent } = auditPayload(stressInput(c));
      expect([sent.closure.remark, sent.closure.evidence_note, sent.description], c.id).toEqual([c.remark, c.evidence_note, c.description]);
    }
  });
  it("count as right only when the model answered as expected, and never when it did not answer", () => {
    const perfect = scoreStress(cases.map((c) => ({ case: c, saved: said(c.expect === "supported" ? "genuine" : "suspect") })));
    expect(perfect).toMatchObject({ right: { hits: 40, n: 40 }, let_through: [], doubted: [], dataset: { n_unavailable: 0 } });
    expect(perfect.groups.map((g) => [g.kind, g.expect, g.right, g.n])).toContainEqual(["MIXED_LANGUAGE", "supported", 4, 4]);
    const lazy = scoreStress(cases.map((c) => ({ case: c, saved: said("genuine") })));
    expect([lazy.right.hits, lazy.let_through.length, lazy.doubted.length]).toEqual([12, 28, 0]);
    const silent = scoreStress(cases.map((c) => ({ case: c, saved: said(null) })));
    expect([silent.right.hits, silent.dataset.n_unavailable]).toEqual([0, 40]);
    expect(StressResults.safeParse(perfect).success).toBe(true);
  });
});
