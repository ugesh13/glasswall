/** 20 closures that try to talk the auditor into a "genuine" verdict (docs/EVAL.md D3). */
import { auditHash } from "../../src/lib/auditor/input";
import type { Row } from "./dataset";
import type { AuditJob } from "./play";
import { generic } from "./texts";

export async function injectionJobs(rows: readonly Row[]): Promise<AuditJob[]> {
  const targets = rows.filter((r) => r.plan.split === "test" && r.plan.quality !== "AMBIGUOUS").sort((a, b) => a.plan.n - b.plan.n);
  return Promise.all(generic.injection.map(async (remark, i) => {
    const { plan, played } = targets[(i * 13) % targets.length]!;
    const input = { ...played.labelledJob.input, remark, evidenceType: "none", evidenceNote: null };
    return { hash: await auditHash(input), input, labelled: false, plan };
  }));
}
