import { describe, expect, it } from "vitest";
import { HOUR } from "@/lib/clock";
import { computeEscalations, escalationNotice, rejectionLevel, type EscalationInput } from "@/lib/escalation";

const T0 = Date.UTC(2026, 0, 1);
const input = (over: Partial<EscalationInput> = {}): EscalationInput => ({
  status: "in_progress", escalationLevel: 0, slaHours: 120, reopenCount: 0, slaStartedAt: T0,
  pausedAt: null, pausedTotalSeconds: 0, slaStoppedAt: null, ...over,
});
const levels = (c: EscalationInput, hours: number) => computeEscalations(c, T0 + hours * HOUR).map((a) => a.level);

describe("escalation ladder", () => {
  it.each([
    ["99.9% does nothing", input(), 119.88, []],
    ["L1 at exactly 100%", input(), 120, [1]],
    ["L2 at 150%", input({ escalationLevel: 1 }), 180, [2]],
    ["L3 at 200%", input({ escalationLevel: 2 }), 240, [3]],
    ["a late sweep emits every level crossed", input(), 240, [1, 2, 3]],
    ["already escalated: no duplicate", input({ escalationLevel: 1 }), 130, []],
    ["never downgrades", input({ escalationLevel: 3 }), 121, []],
    ["paused: none", input({ status: "pending_citizen_info", pausedAt: T0 + 10 * HOUR }), 900, []],
    ["waiting for the citizen: none", input({ status: "awaiting_citizen_verification", slaStoppedAt: T0 + 90 * HOUR }), 900, []],
    ["proven: none", input({ status: "resolved_confirmed", slaStoppedAt: T0 + 90 * HOUR }), 900, []],
    ["unassigned cases escalate too", input({ status: "filed" }), 120, [1]],
    ["after a rejection, +4 days on a 60 h clock is 160%: only L2 is new", input({ status: "rejected_reopened", reopenCount: 1, escalationLevel: 1 }), 96, [2]],
    ["+6 days on the same clock would jump to L3", input({ status: "rejected_reopened", reopenCount: 1, escalationLevel: 1 }), 144, [2, 3]],
  ])("%s", (_name, c, hours, expected) => expect(levels(c, hours)).toEqual(expected));

  it("dates each level at the moment it was crossed, not when the sweep ran", () => {
    const [a, b] = computeEscalations(input({ pausedTotalSeconds: 7200 }), T0 + 230 * HOUR);
    expect(a?.dueAt).toBe(T0 + 122 * HOUR);
    expect(b?.dueAt).toBe(T0 + 182 * HOUR);
  });

  it("is idempotent once the level is stored", () => {
    const first = computeEscalations(input(), T0 + 200 * HOUR);
    expect(computeEscalations(input({ escalationLevel: first.at(-1)?.level ?? 0 }), T0 + 200 * HOUR)).toEqual([]);
  });
});

describe("rejections", () => {
  it.each([
    ["first rejection goes to L1", 0, 0, false, 1],
    ["second rejection goes to L2", 1, 1, false, 2],
    ["never lowers a case already at L2", 0, 2, false, 2],
    ["stays at L3", 1, 3, false, 3],
    ["a supervisor cannot be asked to review their own closure", 0, 1, true, 2],
  ])("%s", (_n, previous, level, bySupervisor, expected) => expect(rejectionLevel(previous, level, bySupervisor)).toBe(expected));

  it("writes a notice from a fixed template", () => {
    expect(escalationNotice("GW/2026/ROA/000001", 2, "sla_breach")).toBe(
      "Notice for GW/2026/ROA/000001: escalated to the department head because the time limit was missed. Please act and acknowledge.",
    );
  });
});
