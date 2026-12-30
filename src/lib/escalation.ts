import type { Ms } from "./clock";
import { elapsedMs, budgetMs, reachesAt, type SlaClock } from "./sla";
import { type Status, WITH_DEPARTMENT } from "./state-machine";

export type EscalationLevel = 1 | 2 | 3;
export type EscalationReason = "sla_breach" | "citizen_rejection" | "audit_override";

/** PRD section 6. Share of the SLA budget at which each level is reached. */
export const LADDER: readonly { level: EscalationLevel; share: number }[] = [
  { level: 1, share: 1 },
  { level: 2, share: 1.5 },
  { level: 3, share: 2 },
];

export const LEVEL_NAMES: Record<EscalationLevel, string> = {
  1: "Department supervisor",
  2: "Department head",
  3: "Nodal grievance officer",
};

export interface EscalationInput extends SlaClock {
  status: Status;
  escalationLevel: number;
}

export interface EscalationAction {
  level: EscalationLevel;
  reason: EscalationReason;
  dueAt: Ms;
}

/** Every level the clock has crossed and the case has not reached yet. Pure and idempotent. */
export function computeEscalations(c: EscalationInput, now: Ms): EscalationAction[] {
  if (!WITH_DEPARTMENT.includes(c.status) || c.pausedAt !== null || c.slaStoppedAt !== null) return [];
  const used = elapsedMs(c, now) / budgetMs(c);
  return LADDER.filter((step) => step.level > c.escalationLevel && used >= step.share).map((step) => ({
    level: step.level,
    reason: "sla_breach",
    dueAt: reachesAt(c, step.share),
  }));
}

/** First rejection goes to the supervisor, any later one to the head. A case never moves down. */
export function rejectionLevel(previousRejections: number, currentLevel: number, closedBySupervisor: boolean): EscalationLevel {
  const base = previousRejections === 0 && !closedBySupervisor ? 1 : 2;
  return Math.min(3, Math.max(base, currentLevel)) as EscalationLevel;
}

const REASON_TEXT: Record<EscalationReason, string> = {
  sla_breach: "the time limit was missed",
  citizen_rejection: "the citizen said the problem is not fixed",
  audit_override: "an officer overrode the closure audit",
};

export const escalationReasonText = (reason: EscalationReason): string => REASON_TEXT[reason];

/** Fixed template, no AI. Contains no personal data, so it may be shown on the case page. */
export const escalationNotice = (refNo: string, level: EscalationLevel, reason: EscalationReason): string =>
  reason === "audit_override"
    ? `Notice for ${refNo}: ${REASON_TEXT[reason]}. The ${LEVEL_NAMES[level].toLowerCase()} should review the justification.`
    : `Notice for ${refNo}: escalated to the ${LEVEL_NAMES[level].toLowerCase()} because ${REASON_TEXT[reason]}. Please act and acknowledge.`;
