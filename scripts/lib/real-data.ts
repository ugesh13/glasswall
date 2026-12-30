/** Turns the public BBMP Sahaaya 2.0 export into counts per ward, category and year. Rows are read one at a
 *  time from the compressed stream. Staff names and staff remarks are never kept, not even in memory. */
import type { Readable } from "node:stream";

export interface WardStat { ward: string; category: string; year: number; filed: number; closed: number; rated: number; one_star: number; reopened: number }
export interface RealSummary { stats: WardStat[]; rows: number; dropped: number; from: string; to: string }

const NEEDED = ["Category", "Grievance Date", "Ward Name", "Grievance Status", "Rating"] as const;
/** "Closed" and "Resolved" are both the authority's own word that it is finished. */
const CLOSED = new Set(["closed", "resolved"]);
const YEARS = { from: 2020, to: 2026 }; // the export holds a few impossible dates, such as 1900 and 2048

/** A small CSV reader for quoted fields that may hold commas, quotes and line breaks. */
export async function* csvRows(stream: AsyncIterable<Buffer | string>): AsyncGenerator<string[]> {
  const decoder = new TextDecoder();
  let row: string[] = [], field = "", quoted = false, pendingQuote = false;
  for await (const chunk of stream) {
    for (const c of typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true })) {
      if (pendingQuote) {
        pendingQuote = false;
        if (c === '"') { field += '"'; continue; }
        quoted = false;
      }
      if (quoted) { if (c === '"') pendingQuote = true; else field += c; }
      else if (c === '"' && field === "") quoted = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n") { row.push(field); field = ""; yield row; row = []; }
      else if (c !== "\r") field += c;
    }
  }
  if (field !== "" || row.length > 0) { row.push(field); yield row; }
}

const clean = (text: string | undefined): string => (text ?? "").replace(/\s+/g, " ").trim();

export async function summarise(stream: Readable | AsyncIterable<Buffer | string>): Promise<RealSummary> {
  const groups = new Map<string, WardStat>();
  let at: Record<(typeof NEEDED)[number], number> | null = null;
  let rows = 0, dropped = 0, from = "9999", to = "0000";
  for await (const r of csvRows(stream)) {
    if (!at) {
      const header = r.map((h) => clean(h).replace(/^\uFEFF/, ""));
      const missing = NEEDED.filter((n) => !header.includes(n));
      if (missing.length > 0) throw new Error(`The file has changed: no column ${missing.join(", ")}`);
      at = Object.fromEntries(NEEDED.map((n) => [n, header.indexOf(n)])) as Record<(typeof NEEDED)[number], number>;
      continue;
    }
    rows++;
    const [ward, category, day] = [clean(r[at["Ward Name"]]), clean(r[at.Category]), clean(r[at["Grievance Date"]]).slice(0, 10)];
    const year = Number(day.slice(0, 4));
    if (!ward || !category || !(year >= YEARS.from && year <= YEARS.to)) { dropped++; continue; }
    if (day < from) from = day;
    if (day > to) to = day;
    const key = `${ward}\u0000${category}\u0000${year}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { ward, category, year, filed: 0, closed: 0, rated: 0, one_star: 0, reopened: 0 }));
    const status = clean(r[at["Grievance Status"]]).toLowerCase();
    const stars = Number(clean(r[at.Rating]) || 0);
    g.filed++;
    if (status === "reopen") g.reopened++;
    if (CLOSED.has(status)) {
      g.closed++;
      if (stars >= 1 && stars <= 5) { g.rated++; if (stars === 1) g.one_star++; }
    }
  }
  const stats = [...groups.values()].sort((a, b) => (a.ward < b.ward ? -1 : a.ward > b.ward ? 1 : a.category < b.category ? -1 : a.category > b.category ? 1 : a.year - b.year));
  return { stats, rows, dropped, from, to };
}
