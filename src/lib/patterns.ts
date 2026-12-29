/** Pattern flags (PRD section 7). A flag is a reason to look, not a finding of wrongdoing. */
export const MIN_CASES = 15;
export const CHRONIC_BREACH_RATE = 0.4;
export const CHRONIC_MEDIAN_FACTOR = 1.5;
export const REJECTION_PERCENTILE = 0.9;
export const REJECTION_FLOOR = 0.15; // without a floor the top 10% would be flagged even when all are good
export const BOILERPLATE_SHARE = 0.3;
export const BOILERPLATE_MIN_REPEATS = 3;
export const BURST_CLOSURES = 8;
export const BURST_WINDOW_MINUTES = 10;
export const BURST_MAX_MEDIAN_LENGTH = 60;
export const OVERRIDE_SHARE = 0.25;
export const SILENCE_SHARE = 0.6;

export const PATTERN_KINDS = [
  "CHRONIC_DELAY", "HIGH_REJECTION", "BOILERPLATE_CLOSURES", "BURST_CLOSING", "OVERRIDE_HEAVY", "CLOSE_THEN_SILENCE",
] as const;
export type PatternKind = (typeof PATTERN_KINDS)[number];
export type Scope = "department" | "officer" | "zone";

export interface ScopeStats {
  scope: Scope;
  departmentId: string | null;
  officerPseudonym: string | null;
  zone: string | null;
  cases: number;
  breached: number;
  medianHours: number | null;
  closures: number;
  rejected: number;
  overrides: number;
  repeatedRemarks: number;
  closedCases: number;
  closedUnverified: number;
  largestBurst: number;
}

export interface PatternFlag {
  kind: PatternKind;
  scope: Scope;
  departmentId: string | null;
  officerPseudonym: string | null;
  zone: string | null;
  n: number;
  stat: number;
  threshold: number;
}

/** Linear-interpolated percentile, the same definition as Postgres percentile_cont. */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (sorted.length - 1) * p;
  const low = sorted[Math.floor(at)] ?? 0;
  const high = sorted[Math.ceil(at)] ?? low;
  return low + (high - low) * (at - Math.floor(at));
}

const share = (part: number, whole: number): number => (whole === 0 ? 0 : part / whole);

export function computePatternFlags(stats: readonly ScopeStats[], overallMedianHours: Record<Scope, number>): PatternFlag[] {
  const flags: PatternFlag[] = [];
  for (const scope of ["department", "officer", "zone"] as const) {
    const eligible = stats.filter((s) => s.scope === scope && s.cases >= MIN_CASES);
    // Departments and zones are compared with departments; officers with officers.
    const peers = stats.filter((s) => s.scope === (scope === "officer" ? "officer" : "department") && s.closures >= MIN_CASES);
    const rejectionLine = Math.max(REJECTION_FLOOR, percentile(peers.map((s) => share(s.rejected, s.closures)), REJECTION_PERCENTILE));
    for (const s of eligible) {
      const add = (kind: PatternKind, n: number, stat: number, threshold: number) =>
        flags.push({ kind, scope, departmentId: s.departmentId, officerPseudonym: s.officerPseudonym, zone: s.zone, n, stat, threshold });
      const breachRate = share(s.breached, s.cases);
      const medianRatio = share(s.medianHours ?? 0, overallMedianHours[scope]);
      if (breachRate > CHRONIC_BREACH_RATE) add("CHRONIC_DELAY", s.cases, breachRate, CHRONIC_BREACH_RATE);
      else if (medianRatio > CHRONIC_MEDIAN_FACTOR) add("CHRONIC_DELAY", s.cases, medianRatio, CHRONIC_MEDIAN_FACTOR);
      if (s.closures >= MIN_CASES) {
        const rejection = share(s.rejected, s.closures);
        if (rejection > rejectionLine) add("HIGH_REJECTION", s.closures, rejection, rejectionLine);
        const repeated = share(s.repeatedRemarks, s.closures);
        if (repeated >= BOILERPLATE_SHARE) add("BOILERPLATE_CLOSURES", s.closures, repeated, BOILERPLATE_SHARE);
        const overridden = share(s.overrides, s.closures);
        if (overridden > OVERRIDE_SHARE) add("OVERRIDE_HEAVY", s.closures, overridden, OVERRIDE_SHARE);
      }
      if (s.closedCases >= MIN_CASES) {
        const silent = share(s.closedUnverified, s.closedCases);
        if (silent > SILENCE_SHARE) add("CLOSE_THEN_SILENCE", s.closedCases, silent, SILENCE_SHARE);
      }
      if (scope === "officer" && s.largestBurst >= BURST_CLOSURES) add("BURST_CLOSING", s.cases, s.largestBurst, BURST_CLOSURES);
    }
  }
  return flags;
}

/** Largest number of short closures one officer submitted inside any 10-minute window. */
export function largestBurst(closures: readonly { at: number; length: number }[]): number {
  const sorted = [...closures].sort((a, b) => a.at - b.at);
  const windowMs = BURST_WINDOW_MINUTES * 60_000;
  let best = 0;
  for (let end = 0, start = 0; end < sorted.length; end++) {
    while ((sorted[end]?.at ?? 0) - (sorted[start]?.at ?? 0) > windowMs) start++;
    const inWindow = sorted.slice(start, end + 1);
    if (inWindow.length > best && percentile(inWindow.map((c) => c.length), 0.5) < BURST_MAX_MEDIAN_LENGTH) best = inWindow.length;
  }
  return best;
}
