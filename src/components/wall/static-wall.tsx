import type { WallState } from "@/lib/services/public";

export interface Pane { refNo: string; state: WallState }
export const COLS = 12;

const FILL: Record<WallState, string> = { proven: "url(#gw-clear)", unproven: "url(#gw-frost)", rejected: "url(#gw-broken)", open: "#131d30" };
const EDGE: Record<WallState, string> = { proven: "#2dd4bf", unproven: "#f59e0b", rejected: "#ef4444", open: "#2b3a55" };
const CRACKS = ["M3 2 7.5 5.5 6 8M7.5 5.5 13 3M7.5 5.5 11 10", "M12 0 9 4.5 13 8M9 4.5 3 3M9 4.5 6 10", "M2 9 6 5 5 0M6 5 14 6M6 5 9 10"];

/** The wall without WebGL. Oldest cases on the left, newest on the right. Rendered on the server, so it is there before any script runs. */
export function StaticWall({ panes }: { panes: readonly Pane[] }) {
  const rows = Math.ceil(panes.length / COLS);
  return (
    <svg viewBox={`0 0 ${COLS * 17 - 1} ${rows * 13 - 1}`} className="block w-full" aria-hidden="true">
      <defs>
        <linearGradient id="gw-clear" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2dd4bf" stopOpacity=".5" /><stop offset=".45" stopColor="#2dd4bf" stopOpacity=".16" /><stop offset="1" stopColor="#2dd4bf" stopOpacity=".32" /></linearGradient>
        <linearGradient id="gw-frost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f3c36c" stopOpacity=".55" /><stop offset="1" stopColor="#b9770b" stopOpacity=".5" /></linearGradient>
        <linearGradient id="gw-broken" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ef4444" stopOpacity=".4" /><stop offset="1" stopColor="#7f1d1d" stopOpacity=".35" /></linearGradient>
      </defs>
      {panes.map((p, i) => (
        <g key={p.refNo} transform={`translate(${Math.floor(i / rows) * 17} ${(i % rows) * 13})`}>
          <rect x=".25" y=".25" width="15.5" height="11.5" rx=".6" fill={FILL[p.state]} stroke={EDGE[p.state]} strokeOpacity=".55" strokeWidth=".35" />
          {p.state === "rejected" && <path d={CRACKS[i % CRACKS.length]} fill="none" stroke="#fecaca" strokeWidth=".35" strokeLinejoin="round" />}
        </g>
      ))}
    </svg>
  );
}
