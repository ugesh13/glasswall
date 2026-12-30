import { MINUTE, type Ms } from "./clock";
export const STATUSES = [
  "filed", "assigned", "in_progress", "pending_citizen_info", "closure_submitted", "closure_returned",
  "awaiting_citizen_verification", "resolved_confirmed", "rejected_reopened", "closed_unverified",
] as const;
export type Status = (typeof STATUSES)[number];
export type Actor = "citizen" | "staff" | "system";
export type Role = "citizen" | "officer" | "supervisor" | "admin";

/** The complete list of legal moves and who may make them. Anything else is a 409. */
const MOVES: Record<Status, Partial<Record<Status, Actor>>> = {
  filed: { assigned: "staff" },
  assigned: { in_progress: "staff" },
  in_progress: { pending_citizen_info: "staff", closure_submitted: "staff" },
  pending_citizen_info: { in_progress: "citizen" },
  // The auditor decides where a submitted closure goes. If it was unavailable, staff may try again.
  closure_submitted: { awaiting_citizen_verification: "system", closure_returned: "system", in_progress: "staff" },
  closure_returned: { in_progress: "staff", awaiting_citizen_verification: "staff" },
  awaiting_citizen_verification: { resolved_confirmed: "citizen", rejected_reopened: "citizen", closed_unverified: "system" },
  resolved_confirmed: { rejected_reopened: "citizen" },
  rejected_reopened: { in_progress: "staff" },
  closed_unverified: {},
};

export const canTransition = (from: Status, to: Status, actor: Actor): boolean => MOVES[from][to] === actor;

export class TransitionError extends Error {
  constructor(readonly from: Status, readonly to: Status, readonly actor: Actor) {
    super(`A case that is "${from}" cannot move to "${to}" by ${actor}.`);
  }
}

/** Walks a path one legal step at a time and returns the final status. */
export function advance(from: Status, path: readonly Status[], actor: Actor): Status {
  return path.reduce((current, next) => {
    if (!canTransition(current, next, actor)) throw new TransitionError(current, next, actor);
    return next;
  }, from);
}

/** Statuses where the department still owes an answer, so the SLA clock can breach. */
export const WITH_DEPARTMENT: readonly Status[] = [
  "filed", "assigned", "in_progress", "closure_submitted", "closure_returned", "rejected_reopened",
];

export type StaffAction = "assign_self" | "reassign" | "handoff" | "request_info" | "submit_closure" | "override" | "acknowledge";

export interface ActionContext {
  status: Status;
  ownerId: string | null;
  viewerId: string;
  viewerRole: Role;
  lastVerdict: string | null;
  unacknowledgedEscalation: boolean;
}

/** How long an audit may run. A closure that is older and still has no audit row was cut off half-way
 *  (the server stopped), which counts as "unavailable": otherwise nobody could ever act on the case again. */
export const AUDIT_PATIENCE = 2 * MINUTE;
export const verdictOf = (verdict: string | null, submittedAt: Ms, now: Ms): string | null => verdict ?? (now - submittedAt > AUDIT_PATIENCE ? "unavailable" : null);

const WORKABLE: readonly Status[] = ["assigned", "in_progress", "closure_returned", "rejected_reopened"];

/** One rule set for both the API checks and the buttons on the officer screen. */
export function staffActions(c: ActionContext): StaffAction[] {
  const isStaff = c.viewerRole === "officer" || c.viewerRole === "supervisor";
  if (!isStaff) return [];
  const isOwner = c.ownerId === c.viewerId;
  const isSupervisor = c.viewerRole === "supervisor";
  const workable = WORKABLE.includes(c.status);
  const actions: StaffAction[] = [];
  if (c.status === "filed" && c.ownerId === null) actions.push("assign_self");
  if (isSupervisor && (workable || c.status === "filed")) actions.push("reassign");
  if (workable && c.ownerId !== null && (isOwner || isSupervisor)) actions.push("handoff");
  if (isOwner && (c.status === "assigned" || c.status === "in_progress" || c.status === "rejected_reopened")) actions.push("request_info");
  if (isOwner && (workable || (c.status === "closure_submitted" && c.lastVerdict === "unavailable"))) actions.push("submit_closure");
  if (isOwner && c.status === "closure_returned" && (c.lastVerdict === "suspect" || c.lastVerdict === "invalid")) actions.push("override");
  if (isSupervisor && c.unacknowledgedEscalation) actions.push("acknowledge");
  return actions;
}
