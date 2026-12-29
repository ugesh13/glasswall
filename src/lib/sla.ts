import { HOUR, type Ms, SECOND } from "./clock";

export interface SlaClock {
  slaHours: number; // the snapshot taken when the complaint was filed; never rewritten
  reopenCount: number;
  slaStartedAt: Ms;
  pausedAt: Ms | null;
  pausedTotalSeconds: number;
  slaStoppedAt: Ms | null;
}

/** After a rejection the department gets a fresh clock of half the original time (PRD section 6). */
export const REOPEN_FACTOR = 0.5;

export const budgetMs = (c: Pick<SlaClock, "slaHours" | "reopenCount">): number =>
  c.slaHours * HOUR * (c.reopenCount > 0 ? REOPEN_FACTOR : 1);

/** Time that counts against the department: running time minus every pause. */
export function elapsedMs(c: SlaClock, now: Ms): number {
  const end = c.slaStoppedAt ?? now;
  const openPause = c.pausedAt === null ? 0 : Math.max(0, end - c.pausedAt);
  return Math.max(0, end - c.slaStartedAt - c.pausedTotalSeconds * SECOND - openPause);
}

export type SlaTone = "ok" | "warn" | "breach" | "paused";

export interface SlaState {
  budgetMs: number;
  elapsedMs: number;
  percent: number;
  remainingMs: number; // negative once breached
  breached: boolean;
  paused: boolean;
  stopped: boolean;
  tone: SlaTone;
}

export function slaState(c: SlaClock, now: Ms): SlaState {
  const budget = budgetMs(c);
  const elapsed = elapsedMs(c, now);
  const breached = elapsed >= budget;
  const stopped = c.slaStoppedAt !== null;
  const paused = c.pausedAt !== null && !stopped;
  const percent = (elapsed / budget) * 100;
  return {
    budgetMs: budget,
    elapsedMs: elapsed,
    percent,
    remainingMs: budget - elapsed,
    breached,
    paused,
    stopped,
    tone: paused ? "paused" : breached ? "breach" : percent >= 70 ? "warn" : "ok",
  };
}

/** The moment the clock reaches `share` of its budget (1 = 100%), given the pauses so far. */
export const reachesAt = (c: SlaClock, share: number): Ms =>
  c.slaStartedAt + c.pausedTotalSeconds * SECOND + share * budgetMs(c);
