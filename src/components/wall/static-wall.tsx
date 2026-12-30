import type { WallState } from "@/lib/services/public";

export interface Pane { refNo: string; state: WallState }
export const COLS = 12;

const EDGE: Record<WallState, string> = { proven: "#0d9488", unproven: "#bf8014", rejected: "#b03a34", open: "#7b8ba1" };
const CRACKS = ["M3 2 7.5 5.5 6 8M7.5 5.5 13 3M7.5 5.5 11 10", "M12 0 9 4.5 13 8M9 4.5 3 3M9 4.5 6 10", "M2 9 6 5 5 0M6 5 14 6M6 5 9 10"];

/** The wall without WebGL, before the same photograph. Oldest cases on the left, newest on the right. Rendered on the server, so it is there before any script runs. */
export function StaticWall({ panes }: { panes: readonly Pane[] }) {
  const rows = Math.ceil(panes.length / COLS), W = COLS * 17 - 1, H = rows * 13 - 1;
  const at = panes.map((p, i) => ({ ...p, i, x: Math.floor(i / rows) * 17, y: (i % rows) * 13 }));
  const holes = (keep: (s: WallState) => boolean) => at.filter((p) => keep(p.state)).map((p) => `M${p.x} ${p.y}h16v12h-16z`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" aria-hidden="true">
      <defs>
        <clipPath id="gw-clear"><path d={holes((s) => s !== "unproven")} /></clipPath>
        <clipPath id="gw-frost"><path d={holes((s) => s === "unproven")} /></clipPath>
      </defs>
      <image href="/photo/city-small.webp" width={W} height={H} preserveAspectRatio="xMidYMid slice" clipPath="url(#gw-clear)" />
      <image href="/photo/city-soft.webp" width={W} height={H} preserveAspectRatio="xMidYMid slice" clipPath="url(#gw-frost)" />
      {at.map((p) => (
        <g key={p.refNo} transform={`translate(${p.x} ${p.y})`}>
          <rect x=".2" y=".2" width="15.6" height="11.6" fill={p.state === "unproven" ? "#e9eff5" : p.state === "open" ? "#142b49" : "#fff"} fillOpacity={p.state === "unproven" ? 0.74 : p.state === "open" ? 0.72 : 0} stroke={EDGE[p.state]} strokeWidth=".4" />
          {p.state === "rejected" && <path d={CRACKS[p.i % CRACKS.length]} fill="none" stroke="#fff" strokeWidth=".4" strokeLinejoin="round" />}
        </g>
      ))}
    </svg>
  );
}
