import { normalise } from "../text";
import type { AuditResult } from "./schema";

export const MIN_REMARK = 20;
export const DUPLICATE_LOOKBACK = 100;

/** Deterministic checks that run before the model (docs/AUDITOR.md C5). Null means "ask the model". */
export function precheck(remark: string, recentRemarks: readonly string[]): AuditResult | null {
  if (remark.trim().length < MIN_REMARK) {
    return { verdict: "invalid", score: 0, reason_codes: ["VAGUE_ACTION"], rationale: `The remark is empty or shorter than ${MIN_REMARK} characters, so it cannot name what was done.` };
  }
  const mine = normalise(remark);
  if (recentRemarks.some((r) => normalise(r) === mine)) {
    return { verdict: "invalid", score: 5, reason_codes: ["BOILERPLATE"], rationale: "The same remark, word for word, was already used to close another recent case." };
  }
  return null;
}
