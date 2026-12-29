import Link from "next/link";
import type { CSSProperties } from "react";
import { Tilt } from "./motion/tilt";
import { PARTS } from "./proof-bar";
import { formatCount, formatPct } from "@/lib/format";
import type { ScoreboardRow } from "@/lib/services/public";

/** One glass tower per department. Every tower is equally tall and stands for all complaints of its department,
 *  the floors show what became of them. Sorted by the proven share; the exact numbers are in the table below. */
export function Skyline({ rows }: { rows: readonly ScoreboardRow[] }) {
  const sorted = [...rows].filter((r) => r.filed > 0).sort((a, b) => (a.provenPct ?? 0) - (b.provenPct ?? 0));
  return (
    <Tilt className="skyline" max={9} rest={[-10, -17]}>
      <ul aria-label="Departments, from the lowest proven share to the highest">
        {sorted.map((r, i) => {
          const parts = PARTS.map((p) => ({ ...p, n: p.count(r) })).filter((p) => p.n > 0);
          const floors = parts.map((p) => <i key={p.key} style={{ flex: `${p.n} 1 0`, "--glass": p.fill } as CSSProperties} />);
          return (
            <li key={r.code} style={{ "--turn": i } as CSSProperties}>
              <Link href={`/scoreboard/${r.code}`} prefetch={false}>
                <span className="tower" aria-hidden="true">
                  <span className="face face-back">{floors}</span><span className="face face-far">{floors}</span><span className="face face-side">{floors}</span><span className="face face-front">{floors}</span>
                  <span className="face face-top" style={{ "--glass": parts.at(-1)?.fill } as CSSProperties} />
                </span>
                {/* What is read aloud starts with what is written on screen, so voice control can use it. */}
                <span className="tower-name"><b className="num">{formatPct(r.provenPct)}</b>{" "}<span className="tower-short num">{r.code}</span>{" "}<span className="tower-long">{r.department.replace(/^Department of /, "")}</span><span className="sr-only">, proven resolved out of {formatCount(r.filed)} complaints</span></span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Tilt>
  );
}
