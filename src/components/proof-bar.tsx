import type { ScoreRow } from "@/lib/services/public";
import { formatCount } from "@/lib/format";

/** Every filed case is in exactly one part, so the parts always add up to `filed`. */
export const PARTS = [
  { key: "proven", label: "Proven resolved", fill: "#0d9488", count: (r: ScoreRow) => r.proven },
  { key: "unproven", label: "Closed, not proven", fill: "#bf8014", count: (r: ScoreRow) => r.awaiting + r.closed_unverified },
  { key: "rejected", label: "Rejected, reopened", fill: "#b03a34", count: (r: ScoreRow) => r.reopened_open },
  { key: "open", label: "Still open", fill: "#7b8ba1", count: (r: ScoreRow) => r.still_open },
] as const;

export function ProofBar({ row, tall }: { row: ScoreRow; tall?: boolean }) {
  const parts = PARTS.map((p) => ({ ...p, n: p.count(row) })).filter((p) => p.n > 0);
  return (
    <div role="img" aria-label={`Of ${formatCount(row.filed)} complaints: ${parts.map((p) => `${formatCount(p.n)} ${p.label.toLowerCase()}`).join(", ")}`} className={`flex gap-0.5 overflow-hidden rounded-sm ${tall ? "h-6" : "h-3.5 min-w-40"}`}>
      {parts.map((p) => <span key={p.key} title={`${p.label}: ${formatCount(p.n)} of ${formatCount(row.filed)}`} style={{ flex: `${p.n} 1 0`, background: p.fill }} />)}
    </div>
  );
}

/** With a row, the legend also says how many cases each part holds. */
export function ProofLegend({ row }: { row?: ScoreRow }) {
  return (
    <ul className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
      {PARTS.map((p) => <li key={p.key} className="flex items-center gap-2"><span className="size-3 rounded-[2px]" style={{ background: p.fill }} />{p.label}{row && <b className="num font-semibold">{formatCount(p.count(row))}</b>}</li>)}
    </ul>
  );
}
