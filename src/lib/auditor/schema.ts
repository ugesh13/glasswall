import { z } from "zod";

export const NEGATIVE_CODES = [
  "BOILERPLATE", "VAGUE_ACTION", "NO_EVIDENCE", "UNVERIFIABLE_CLAIM", "CONTRADICTS_COMPLAINT", "WRONG_ISSUE",
  "WRONG_LOCATION", "REFERRED_AWAY", "CITIZEN_BLAMED", "TOO_FAST_FOR_CLAIM", "INSTRUCTION_IN_TEXT",
] as const;
export const POSITIVE_CODES = ["SPECIFIC_ACTION", "EVIDENCE_FITS"] as const;

export const AuditSchema = z
  .object({
    verdict: z.enum(["genuine", "suspect", "invalid"]),
    score: z.number().int().min(0).max(100),
    reason_codes: z.array(z.enum([...NEGATIVE_CODES, ...POSITIVE_CODES])).min(1).max(4),
    rationale: z.string().max(280),
  })
  .strict();
export type AuditResult = z.infer<typeof AuditSchema>;
export type ReasonCode = AuditResult["reason_codes"][number];

/** Rules a JSON schema cannot express. An inconsistent answer counts as no answer. */
export function isConsistent(a: AuditResult): boolean {
  if (a.verdict === "genuine") return a.reason_codes.includes("SPECIFIC_ACTION") && a.score >= 60;
  return a.reason_codes.some((c) => (NEGATIVE_CODES as readonly string[]).includes(c));
}
