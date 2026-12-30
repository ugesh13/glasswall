import type { Rate } from "@/lib/validation/metrics";

const percent = (v: number) => `${(v * 100).toFixed(1)}%`;
export const rateText = (r: Rate): string => (r.value === null ? "not measured" : percent(r.value));
export const rangeText = (r: Rate): string => (r.ci95 ? `${percent(r.ci95[0])} to ${percent(r.ci95[1])}` : "no range");

/** A dot for the result and a line for the 95% range, on a scale from 0 to 100%. */
export function Interval({ rate, main }: { rate: Rate; main?: boolean }) {
  if (rate.value === null) return <span className="text-muted">not measured</span>;
  const [low, high] = rate.ci95 ?? [rate.value, rate.value];
  return (
    <div className="grid min-w-48 grid-cols-[1fr_4.25rem] items-center gap-3" title={`${rate.hits} of ${rate.n}, 95% range ${rangeText(rate)}`}>
      <div className="relative h-4" aria-hidden="true">
        <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
        <span className={`absolute top-1/2 h-1 -translate-y-1/2 rounded-full ${main ? "bg-proven/50" : "bg-quiet"}`} style={{ left: `${low * 100}%`, width: `${Math.max(0.5, (high - low) * 100)}%` }} />
        <span className={`absolute top-1/2 size-2.5 -translate-1/2 rounded-full ring-2 ring-white ${main ? "bg-proven" : "bg-muted"}`} style={{ left: `${rate.value * 100}%` }} />
      </div>
      <span className="num text-right whitespace-nowrap">{percent(rate.value)}</span>
    </div>
  );
}
