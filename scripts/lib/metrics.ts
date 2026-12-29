/** Small, tested statistics for scripts/eval.ts. */
import type { Rate } from "../../src/lib/validation/metrics";

const round = (x: number) => Math.round(x * 10_000) / 10_000;

/** A share with its 95% Wilson interval. */
export function rate(hits: number, n: number): Rate {
  if (n === 0) return { value: null, ci95: null, hits, n };
  const z = 1.959964;
  const p = hits / n;
  const mid = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const half = (z / (1 + (z * z) / n)) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return { value: round(p), ci95: [round(Math.max(0, mid - half)), round(Math.min(1, mid + half))], hits, n };
}

export interface Confusion { tp: number; fp: number; tn: number; fn: number }
/** "Positive" = an unsupported closure. */
export function confusion(items: readonly { fake: boolean; flagged: boolean }[]): Confusion {
  const c = { tp: 0, fp: 0, tn: 0, fn: 0 };
  for (const i of items) c[i.fake ? (i.flagged ? "tp" : "fn") : i.flagged ? "fp" : "tn"]++;
  return c;
}
export function scores({ tp, fp, fn }: Confusion) {
  const precision = rate(tp, tp + fp);
  const recall = rate(tp, tp + fn);
  const f1 = 2 * tp + fp + fn === 0 ? null : round((2 * tp) / (2 * tp + fp + fn));
  return { precision, recall, f1 };
}

const KEYWORDS = ["action taken", "closed", "as per rules", "forwarded", "complainant not available"];
/** Baseline B1 (docs/EVAL.md D3): a short remark, or an empty phrase without any number in it. */
export const ruleBaseline = (remark: string): boolean => {
  const text = remark.trim().toLowerCase();
  return text.length < 40 || (KEYWORDS.some((k) => text.includes(k)) && !/\d/.test(text));
};

export const median = (values: readonly number[]): number | null => {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
