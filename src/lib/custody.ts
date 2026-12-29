import type { Ms } from "./clock";

/** Splits a case's life into stretches of three kinds, using only what the public timeline shows. */
export type Phase = "in_time" | "late" | "with_citizen";
export interface Stretch { phase: Phase; from: Ms; until: Ms }
interface Event { type: string; at: Ms }

/** Events written in one step carry (almost) the same time; escalations are stamped 1 ms apart. */
const SAME_STEP = 5;

export function stretches(events: readonly Event[], end: Ms): Stretch[] {
  const out: Stretch[] = [];
  let phase: Phase | null = null;
  let from = 0;
  const change = (next: Phase | null, at: Ms) => {
    if (next === phase) return;
    if (phase !== null && at > from) out.push({ phase, from, until: at });
    phase = next;
    from = at;
  };
  let late = false;
  events.forEach((e, i) => {
    const near = (type: string) => events.some((o, j) => j !== i && o.type === type && Math.abs(o.at - e.at) <= SAME_STEP);
    switch (e.type) {
      case "filed": change("in_time", e.at); break;
      case "info_requested": change("with_citizen", e.at); break;
      case "info_received": change(late ? "late" : "in_time", e.at); break;
      // A returned closure stays with the department. A closure with no audit answer is the last event of its kind.
      case "audit_completed": if (!near("closure_returned")) change("with_citizen", e.at); break;
      case "override": change("with_citizen", e.at); break;
      case "verified_reject": late = false; change("in_time", e.at); break;
      case "escalated": if (!near("verified_reject")) { late = true; if (phase !== "with_citizen") change("late", e.at); } break;
      case "verified_confirm": case "auto_expired": change(null, e.at); break;
    }
  });
  if (phase !== null && end > from) out.push({ phase, from, until: end });
  return out;
}

export interface Holder { holder: string | null; kind: string; from: Ms; until: Ms | null; hours: number; reason?: string }
export interface HolderBar extends Holder { until: Ms; share: number; pieces: { phase: Phase; share: number }[] }

/** One entry per holder, each cut into its in-time, late and with-citizen parts. */
export function holderBars(custody: readonly Holder[], events: readonly Event[], filedAt: Ms, now: Ms): HolderBar[] {
  const finished = events.findLast((e) => e.type === "verified_confirm" || e.type === "auto_expired");
  const lastReject = events.findLast((e) => e.type === "verified_reject");
  const end = finished && (!lastReject || lastReject.at < finished.at) ? finished.at : now;
  const first = custody[0]?.from ?? end;
  const waiting: Holder[] = first - filedAt > 60_000 ? [{ holder: null, kind: "unassigned", from: filedAt, until: first, hours: (first - filedAt) / 3_600_000 }] : [];
  const parts = stretches(events, end);
  const total = Math.max(1, end - filedAt);
  return [...waiting, ...custody].map((h) => {
    const until = Math.min(end, h.until ?? end);
    const length = Math.max(1, until - h.from);
    const pieces = parts.flatMap((p) => {
      const overlap = Math.min(until, p.until) - Math.max(h.from, p.from);
      return overlap > 0 ? [{ phase: p.phase, share: overlap / length }] : [];
    });
    return { ...h, until, share: length / total, pieces };
  });
}
