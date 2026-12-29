import { Who } from "./chips";
import { type Holder, holderBars, type Phase } from "@/lib/custody";
import type { Ms } from "@/lib/clock";
import { formatDateTime, formatHours } from "@/lib/format";
import { CUSTODY } from "@/lib/labels";

const PHASE: Record<Phase, { fill: string; label: string }> = {
  in_time: { fill: "#2dd4bf", label: "With the department, in time" },
  late: { fill: "#ef4444", label: "With the department, late" },
  with_citizen: { fill: "#64748b", label: "Waiting for the citizen" },
};
const ORDER: Phase[] = ["in_time", "late", "with_citizen"];
const nameOf = (h: { holder: string | null }) => h.holder ?? "Nobody";

export function CustodyBar({ custody, events, filedAt, now }: { custody: readonly Holder[]; events: readonly { type: string; at: Ms }[]; filedAt: Ms; now: Ms }) {
  const bars = holderBars(custody, events, filedAt, now);
  const reasons = bars.some((b) => b.reason);
  const used = ORDER.filter((p) => bars.some((b) => b.pieces.some((x) => x.phase === p)));
  return (
    <div className="grid gap-6">
      <div className="grid gap-3" role="img" aria-label={`Who held this case: ${bars.map((b) => `${nameOf(b)} for ${formatHours(b.hours)}`).join(", then ")}. The table below has the same facts.`}>
        <div className="flex gap-1">
          {bars.map((b, i) => (
            <div key={i} className="grid min-w-3 gap-2" style={{ flex: `${Math.max(b.share, 0.012)} 1 0` }} title={`${nameOf(b)}, ${formatHours(b.hours)}`}>
              <div className="flex h-12 gap-0.5 overflow-hidden rounded-sm">
                {b.holder === null
                  ? <span className="flex-1 bg-[repeating-linear-gradient(135deg,#334155_0_6px,#1e293b_6px_12px)]" />
                  : b.pieces.map((p, j) => <span key={j} className="grow-0" style={{ flexGrow: p.share, flexBasis: 0, background: PHASE[p.phase].fill }} />)}
              </div>
              {b.share > 0.14 && (
                <p className="text-sm leading-snug"><span className="block truncate font-medium"><Who name={b.holder} /></span><span className="text-muted">{formatHours(b.hours)}</span></p>
              )}
            </div>
          ))}
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {used.map((p) => <li key={p} className="flex items-center gap-2"><span className="size-3 rounded-[2px]" style={{ background: PHASE[p].fill }} />{PHASE[p].label}</li>)}
      </ul>
      <div className="table-scroll">
        <table className="table">
          <caption className="sr-only">Everyone who held this case</caption>
          <thead><tr><th scope="col">Holder</th><th scope="col">How it reached them</th>{reasons && <th scope="col">Reason</th>}<th scope="col">From</th><th scope="col">Until</th><th scope="col" className="right">Held for</th></tr></thead>
          <tbody>
            {bars.map((b, i) => (
              <tr key={i}>
                <th scope="row" className="!text-base !text-text"><Who name={b.holder} /></th>
                <td>{CUSTODY[b.kind] ?? b.kind}</td>
                {reasons && <td className="min-w-48 break-words">{b.reason ?? ""}</td>}
                <td className="whitespace-nowrap">{formatDateTime(b.from)}</td>
                <td className="whitespace-nowrap">{custody.at(-1)?.from === b.from && b.until === now ? "now" : formatDateTime(b.until)}</td>
                <td className="num right whitespace-nowrap">{formatHours(b.hours)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
