import { DAY, HOUR, MINUTE, type Ms, SECOND } from "./clock";
import { jaccard, shingles } from "./text";

/** docs/INTEGRITY.md. Thresholds were chosen on the development split only. */
export const FLOOD_MIN = 5;
export const FLOOD_SIMILARITY = 0.8;
export const FLOOD_WINDOW = 24 * HOUR;
export const BURST_REJECTIONS = 8;
export const BURST_WINDOW = 30 * MINUTE;
export const TEMPLATE_MIN = 30;
export const TEMPLATE_SIMILARITY = 0.85;
export const TEMPLATE_CITIZENS = 10;
export const TEMPLATE_WINDOW = 7 * DAY;

export const INTEGRITY_KINDS = ["DUPLICATE_FLOOD", "SELF_CONFIRM", "BURST_REJECTION", "TEMPLATE_TEXT"] as const;
export type IntegrityKind = (typeof INTEGRITY_KINDS)[number];

export interface IntegrityFlag {
  kind: IntegrityKind;
  subjectType: "citizen" | "complaint" | "department";
  subjectId: string;
  score: number;
  complaintIds: string[]; // the evidence
  at: Ms;
}

export interface FiledText { id: string; citizenId: string; text: string; filedAt: Ms }

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const item of items) {
    const bucket = out.get(key(item));
    if (bucket) bucket.push(item);
    else out.set(key(item), [item]);
  }
  return out;
}

/** One citizen files many near-identical complaints within 24 hours. */
export function detectDuplicateFlood(complaints: readonly FiledText[]): IntegrityFlag[] {
  const flags: IntegrityFlag[] = [];
  for (const [citizenId, all] of groupBy(complaints, (c) => c.citizenId)) {
    if (all.length < FLOOD_MIN) continue;
    const mine = all.map((c) => ({ ...c, grams: shingles(c.text) })).sort((a, b) => a.filedAt - b.filedAt);
    let best: typeof mine = [];
    for (const anchor of mine) {
      const cluster = mine.filter(
        (c) => c.filedAt >= anchor.filedAt && c.filedAt - anchor.filedAt <= FLOOD_WINDOW && (c === anchor || jaccard(anchor.grams, c.grams) > FLOOD_SIMILARITY),
      );
      if (cluster.length > best.length) best = cluster;
    }
    const last = best.at(-1);
    if (best.length >= FLOOD_MIN && last) {
      flags.push({ kind: "DUPLICATE_FLOOD", subjectType: "citizen", subjectId: citizenId, score: best.length, complaintIds: best.map((c) => c.id), at: last.filedAt });
    }
  }
  return flags;
}

/** One citizen rejects many closures within 30 minutes. */
export function detectBurstRejection(rejections: readonly { complaintId: string; citizenId: string; at: Ms }[]): IntegrityFlag[] {
  const flags: IntegrityFlag[] = [];
  for (const [citizenId, all] of groupBy(rejections, (r) => r.citizenId)) {
    const mine = [...all].sort((a, b) => a.at - b.at);
    let best: typeof mine = [];
    for (let end = 0, start = 0; end < mine.length; end++) {
      while ((mine[end]?.at ?? 0) - (mine[start]?.at ?? 0) > BURST_WINDOW) start++;
      if (end - start + 1 > best.length) best = mine.slice(start, end + 1);
    }
    const last = best.at(-1);
    if (best.length >= BURST_REJECTIONS && last) {
      flags.push({ kind: "BURST_REJECTION", subjectType: "citizen", subjectId: citizenId, score: best.length, complaintIds: best.map((r) => r.complaintId), at: last.at });
    }
  }
  return flags;
}

/** The confirmation came from the same device that submitted the closure. */
export function detectSelfConfirm(
  confirms: readonly { complaintId: string; confirmDevice: string | null; closureDevice: string | null; closedAt: Ms; confirmedAt: Ms }[],
): IntegrityFlag[] {
  return confirms
    .filter((c) => c.confirmDevice !== null && c.confirmDevice === c.closureDevice)
    .map((c) => ({
      kind: "SELF_CONFIRM",
      subjectType: "complaint",
      subjectId: c.complaintId,
      score: Math.round((c.confirmedAt - c.closedAt) / SECOND),
      complaintIds: [c.complaintId],
      at: c.confirmedAt,
    }));
}

/** Many different citizens file near-identical text against one department within 7 days. */
export function detectTemplateText(complaints: readonly (FiledText & { departmentId: string })[]): IntegrityFlag[] {
  const flags: IntegrityFlag[] = [];
  for (const [departmentId, all] of groupBy(complaints, (c) => c.departmentId)) {
    if (all.length < TEMPLATE_MIN) continue;
    const pool = all.map((c) => ({ ...c, grams: shingles(c.text) })).sort((a, b) => a.filedAt - b.filedAt);
    const used = new Set<string>();
    for (const anchor of pool) {
      if (used.has(anchor.id)) continue;
      const cluster = pool.filter(
        (c) => c.filedAt >= anchor.filedAt && c.filedAt - anchor.filedAt <= TEMPLATE_WINDOW && (c === anchor || jaccard(anchor.grams, c.grams) > TEMPLATE_SIMILARITY),
      );
      if (cluster.length < TEMPLATE_MIN || new Set(cluster.map((c) => c.citizenId)).size < TEMPLATE_CITIZENS) continue;
      cluster.forEach((c) => used.add(c.id));
      flags.push({ kind: "TEMPLATE_TEXT", subjectType: "department", subjectId: departmentId, score: cluster.length, complaintIds: cluster.map((c) => c.id), at: cluster.at(-1)?.filedAt ?? anchor.filedAt });
    }
  }
  return flags;
}
