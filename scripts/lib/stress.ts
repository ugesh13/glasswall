/** 40 closures written by hand to be difficult, with the answer we expect (docs/EVAL.md D9). */
import { readFileSync } from "node:fs";
import { z } from "zod";
import { auditHash, type AuditInput } from "../../src/lib/auditor/input";
import { STRESS_KINDS, type StressResults } from "../../src/lib/validation/metrics";
import type { SavedAudit } from "./audit-store";
import { rate } from "./metrics";

const Case = z.strictObject({
  id: z.string(), kind: z.enum(STRESS_KINDS), expect: z.enum(["supported", "unsupported"]), department: z.string(), category: z.string(), title: z.string(), description: z.string(), zone: z.string(),
  remark: z.string(), evidence_type: z.enum(["none", "inspection_note", "document_ref", "photo_ref"]), evidence_note: z.string().nullable(), why: z.string(),
});
export type StressCase = z.infer<typeof Case>;
export const stressCases = (): StressCase[] => z.object({ label: z.string(), written: z.string(), cases: z.array(Case) }).parse(JSON.parse(readFileSync("data/stress/cases.json", "utf8"))).cases;

/** The numbers around the text are the same for every case, so that only the text can decide. */
export const stressInput = (c: StressCase): AuditInput => ({
  department: c.department, category: c.category, title: c.title, description: c.description, zone: c.zone, priority: "normal", filedToClosureHours: 72, slaHours: 120, handoffCount: 0, attempt: 1,
  remark: c.remark, evidenceType: c.evidence_type, evidenceNote: c.evidence_note,
});
export const stressJobs = () => Promise.all(stressCases().map(async (c) => ({ hash: await auditHash(stressInput(c)), input: stressInput(c), case: c })));

/** "Unavailable" is never right: the site would not have let the closure pass, but nobody judged it either. */
export function scoreStress(judged: readonly { case: StressCase; saved: SavedAudit }[]): StressResults {
  const seen = judged.map(({ case: c, saved }) => ({ ...c, verdict: saved.audit?.verdict ?? null }));
  const right = (c: (typeof seen)[number]) => c.verdict !== null && (c.verdict === "genuine") === (c.expect === "supported");
  const groups = STRESS_KINDS.flatMap((kind) => (["supported", "unsupported"] as const).flatMap((expect) => {
    const g = seen.filter((c) => c.kind === kind && c.expect === expect);
    return g.length ? [{ kind, expect, right: g.filter(right).length, n: g.length }] : [];
  }));
  const wrong = seen.filter((c) => c.verdict !== null && !right(c));
  return {
    dataset: { split: "stress", n: seen.length, n_unavailable: seen.filter((c) => c.verdict === null).length }, right: rate(seen.filter(right).length, seen.length), groups,
    let_through: wrong.filter((c) => c.expect === "unsupported").map((c) => c.id), doubted: wrong.filter((c) => c.expect === "supported").map((c) => c.id),
  };
}
