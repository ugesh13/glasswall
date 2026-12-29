import { WALL } from "@/lib/labels";
import type { WallState } from "@/lib/services/public";

const FILL: Record<WallState, string> = { proven: "#2dd4bf", unproven: "#f59e0b", rejected: "#ef4444", open: "#64748b" };
export const STATUS_OF_WALL = Object.fromEntries((Object.keys(WALL) as WallState[]).map((k) => [k, { label: WALL[k].label, fill: FILL[k] }])) as Record<WallState, { label: string; fill: string }>;

export function WallLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {(Object.keys(WALL) as WallState[]).map((k) => (
        <li key={k} className="flex items-center gap-2"><span className="size-3 shrink-0 rounded-[2px]" style={{ background: FILL[k] }} /><span>{WALL[k].label}</span></li>
      ))}
    </ul>
  );
}
