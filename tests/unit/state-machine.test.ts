import { describe, expect, it } from "vitest";
import { advance, canTransition, staffActions, STATUSES, TransitionError, type ActionContext } from "@/lib/state-machine";

describe("state machine", () => {
  it("lets nobody but the citizen create resolved_confirmed", () => {
    const makers = STATUSES.flatMap((from) => (["citizen", "staff", "system"] as const).filter((a) => canTransition(from, "resolved_confirmed", a)).map((a) => `${from}:${a}`));
    expect(makers).toEqual(["awaiting_citizen_verification:citizen"]);
  });
  it("lets no citizen submit a closure", () => {
    expect(STATUSES.some((s) => canTransition(s, "closure_submitted", "citizen"))).toBe(false);
  });
  it.each([
    ["filed", ["assigned", "in_progress", "closure_submitted"], "staff", "closure_submitted"],
    ["closure_returned", ["in_progress", "closure_submitted"], "staff", "closure_submitted"],
    ["rejected_reopened", ["in_progress"], "staff", "in_progress"],
  ] as const)("walks %s through %j", (from, path, actor, end) => expect(advance(from, path, actor)).toBe(end));
  it.each([
    ["closed_unverified", "resolved_confirmed", "citizen"],
    ["filed", "closure_submitted", "staff"],
    ["pending_citizen_info", "closure_submitted", "staff"],
    ["resolved_confirmed", "in_progress", "staff"],
  ] as const)("refuses %s to %s by %s", (from, to, actor) => expect(() => advance(from, [to], actor)).toThrow(TransitionError));
});

describe("staff actions", () => {
  const ctx = (o: Partial<ActionContext>): ActionContext => ({ status: "in_progress", ownerId: "me", viewerId: "me", viewerRole: "officer", lastVerdict: null, unacknowledgedEscalation: false, ...o });
  it.each([
    ["owner working a case", ctx({}), ["handoff", "request_info", "submit_closure"]],
    ["colleague who does not own it", ctx({ ownerId: "other" }), []],
    ["unassigned case", ctx({ status: "filed", ownerId: null }), ["assign_self"]],
    ["returned closure", ctx({ status: "closure_returned", lastVerdict: "suspect" }), ["handoff", "submit_closure", "override"]],
    ["auditor was unavailable: retry, no override", ctx({ status: "closure_submitted", lastVerdict: "unavailable" }), ["submit_closure"]],
    ["waiting for the citizen", ctx({ status: "awaiting_citizen_verification" }), []],
    ["supervisor over a colleague's case", ctx({ viewerRole: "supervisor", ownerId: "other", unacknowledgedEscalation: true }), ["reassign", "handoff", "acknowledge"]],
    ["admin and citizen get none", ctx({ viewerRole: "admin" }), []],
  ])("%s", (_n, c, expected) => expect(staffActions(c)).toEqual(expected));
});
