/** The answer key for escalation (docs/EVAL.md D4). Written by hand from the policy in PRD section 6.
 *  It must NOT import anything from src/: its whole value is that it was written separately. */
export interface CycleFacts {
  start: number;
  pauses: { from: number; to: number | null }[];
  /** When a closure reached the citizen, or null if the department still holds the case. */
  stop: number | null;
  rejected: boolean;
  closedBySupervisor: boolean;
}
export interface Trigger { level: number; reason: "sla_breach" | "citizen_rejection"; at: number }

const MS_PER_HOUR = 3_600_000;

/** The moment at which `hours` of running time have been used, or null if that never happens. */
function momentReached(c: CycleFacts, end: number, hours: number): number | null {
  let needed = hours * MS_PER_HOUR;
  let from = c.start;
  for (const p of c.pauses) {
    const running = p.from - from;
    if (needed <= running) return from + needed;
    needed -= running;
    if (p.to === null) return null;
    from = p.to;
  }
  return from + needed <= end ? from + needed : null;
}

export function expectedEscalation(slaHours: number, cycles: readonly CycleFacts[], reference: number): { level: number; triggers: Trigger[] } {
  let level = 0;
  let rejections = 0;
  const triggers: Trigger[] = [];
  for (const [i, c] of cycles.entries()) {
    const allowed = i === 0 ? slaHours : slaHours / 2; // a reopened case gets half the time
    for (const [step, share] of [[1, 1], [2, 1.5], [3, 2]] as const) {
      const at = momentReached(c, c.stop ?? reference, allowed * share);
      if (at !== null && step > level) { level = step; triggers.push({ level, reason: "sla_breach", at }); }
    }
    if (c.rejected) {
      rejections++;
      const target = rejections >= 2 || c.closedBySupervisor ? 2 : 1;
      if (target > level) level = target;
      const next = cycles[i + 1];
      if (next) triggers.push({ level, reason: "citizen_rejection", at: next.start });
    }
  }
  return { level, triggers };
}
