import type { Tx } from "../db/types";
import { redate } from "../remark-dates";
import { type SampleRemark, SAMPLES, WEAK_REMARK, withRef } from "../samples";
import type { CaseDetail } from "./reads";

export interface Example { label: string; sample: SampleRemark }

/** Texts for the closure form. A specific one is offered only when it belongs to this very complaint,
 *  because a remark about another street would (rightly) fail the audit. Run with asApp. */
export async function closureExamples(tx: Tx, c: CaseDetail): Promise<Example[]> {
  const weak = { label: "Fill in a stock phrase", sample: WEAK_REMARK };
  const own = SAMPLES.find((s) => s.title === c.title && s.description === c.description);
  if (own) return [weak, { label: "Fill in a specific remark", sample: withRef(c.reopenCount > 0 ? own.second : own.specific, c.refNo) }];
  const [saved] = await tx.query<{ remark: string; evidence_type: SampleRemark["evidenceType"]; evidence_note: string | null }>(
    "select remark, evidence_type, evidence_note from demo_samples where complaint_id = $1 and kind = 'specific'", [c.id],
  );
  if (!saved) return [weak];
  const text = redate({ remark: saved.remark, evidenceNote: saved.evidence_note ?? "" }, c.filedAt, c.now);
  return [weak, { label: "Fill in a specific remark", sample: { ...text, evidenceType: saved.evidence_type } }];
}
