import type { Row } from "./dataset";
import { Rng } from "./rng";

/** The dev cases in a fixed order in which every first N hold each kind of closure in its real share. So a
 *  small sample can be extended later without throwing away what was already asked. */
export function devOrder(rows: readonly Row[]): Row[] {
  const groups = Map.groupBy(rows.filter((r) => r.plan.split === "dev"), (r) => r.plan.quality);
  const ranked = [...groups].flatMap(([quality, list]) => new Rng(`dev-sample:${quality}`).shuffle([...list].sort((a, b) => a.plan.n - b.plan.n)).map((row, i) => ({ row, at: (i + 0.5) / list.length })));
  return ranked.sort((a, b) => a.at - b.at || a.row.plan.n - b.row.plan.n).map((x) => x.row);
}
