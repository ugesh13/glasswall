/** Finds the ward somebody means, from a name as people say or type it. Fixed rules, no outside service. */
export const CORPORATIONS = ["Central", "North", "East", "South", "West"] as const;
export type Corporation = (typeof CORPORATIONS)[number];
export interface Ward { code: string; number: number; name: string; corporation: Corporation; assembly: string }

/** "several" is a reason to ask one more question, never to guess. `corporation` is set when all of them share it. */
export type AreaMatch =
  | { kind: "one"; ward: Ward }
  | { kind: "several"; wards: Ward[]; corporation: Corporation | null }
  | { kind: "none"; pincode: boolean };

export const wardLabel = (w: Pick<Ward, "name" | "corporation">): string => `${w.name} (${w.corporation})`;

const words = (text: string): string[] =>
  text.normalize("NFKC").toLowerCase().replace(/(?<=\b\p{L})\.\s?(?=\p{L}\b|\p{L}{2})/gu, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);

/** One key for the many spellings of a name: Marathahalli, Marathalli; Yeshwanthpura, Yeshwantpur; Indira Nagar. */
export function soundKey(text: string): string {
  const joined = words(text).join("");
  return (joined.slice(0, 1) + joined.slice(1).replace(/h/g, ""))
    .replace(/w/g, "v").replace(/ee/g, "i").replace(/oo/g, "u").replace(/y/g, "i").replace(/(.)\1+/g, "$1").replace(/uram$/, "ur").replace(/[aeiou]+$/, "");
}

const DIRECTION = /\s+(central|north|east|south|west)$/i;
/** Names that people use for a ward whose official name differs. Only well-known ones, each checked by hand. */
const ALSO: Readonly<Record<string, string>> = { ulsoor: "Halasuru", "jeevan bima nagar": "Jeevan Bhimanagar", "city market": "K.R Market" };

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length]!;
}

interface Spoken { raw: string; key: string }
const spoken = (text: string): Spoken => ({ raw: words(text).join(""), key: soundKey(text) });

/** The best hits for a list of names: exact before nearly exact, and the longest name first. The key of a very
 *  short name (Hoodi, HMT) fits too many words, so such a name has to be spelled exactly. */
function hits<T>(said: Spoken[], names: readonly (Spoken & { of: T })[]): T[] {
  let best = 0;
  let found = new Set<T>();
  for (const { raw, key, of } of names) {
    const slack = key.length >= 11 ? 2 : key.length >= 7 ? 1 : 0;
    for (const w of said) {
      const same = key.length < 4 ? w.raw === raw : w.key === key;
      const off = same ? 0 : slack && w.key[0] === key[0] ? distance(w.key, key, slack) : slack + 1;
      if (off > slack) continue;
      const score = key.length + (off === 0 ? 100 : -off);
      if (score > best) { best = score; found = new Set(); }
      if (score === best) found.add(of);
    }
  }
  return [...found];
}

export function matchWards(text: string, wards: readonly Ward[]): AreaMatch {
  const list = words(text.slice(0, 300)).filter((w) => w !== "ward");
  const said = list.flatMap((_, i) => [1, 2, 3, 4].filter((n) => i + n <= list.length).map((n) => spoken(list.slice(i, i + n).join(" "))));
  const also = Object.entries(ALSO).flatMap(([name, official]) => wards.filter((w) => w.name === official).map((of) => ({ ...spoken(name), of })));
  const names = wards.flatMap((of) => { const name = of.name.replace(/\s*\bward\b/i, ""); return [name, name.replace(DIRECTION, "")].map((n) => ({ ...spoken(n), of })); });
  let found = hits(said, [...names, ...also]);

  const number = /\bward\s*(?:no\.?|number|#)?\s*(\d{1,3})\b/i.exec(text)?.[1];
  const numbered = number ? wards.filter((w) => w.number === Number(number)) : [];
  if (numbered.length > 0) { const both = found.filter((w) => numbered.includes(w)); found = both.length > 0 || found.length === 0 ? (both.length > 0 ? both : numbered) : found; }
  // A constituency is no ward, but it narrows the question down.
  if (found.length === 0) { const areas = new Set(hits(said, [...new Set(wards.map((w) => w.assembly))].map((of) => ({ ...spoken(of), of })))); found = wards.filter((w) => areas.has(w.assembly)); }

  const named = CORPORATIONS.filter((c) => list.includes(c.toLowerCase()));
  const inside = found.filter((w) => named.includes(w.corporation));
  if (inside.length > 0) found = inside;
  const [first] = found;
  if (!first) return { kind: "none", pincode: /\b\d{6}\b/.test(text) };
  if (found.length === 1) return { kind: "one", ward: first };
  return { kind: "several", wards: found, corporation: found.every((w) => w.corporation === first.corporation) ? first.corporation : null };
}
