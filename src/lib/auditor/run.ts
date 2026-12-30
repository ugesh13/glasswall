import type { Answer, GenerateJson, Origin } from "../ai/types";
import { SYSTEM_PROMPT } from "./prompt";
import { type AuditResult, AuditSchema, isConsistent } from "./schema";

export type ModelAnswer = Answer<AuditResult>;

/** Null is stored as "unavailable": a failed audit never approves a closure. */
export const callAuditor = (generate: GenerateJson, payload: unknown, origin: Origin = "live", onSpent?: () => void): Promise<ModelAnswer | null> =>
  generate({ task: "audit", system: SYSTEM_PROMPT, input: payload, schema: AuditSchema, accept: isConsistent, origin, ...(onSpent && { onSpent }) });
