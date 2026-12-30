/** Text comparison shared by the pre-checks, the pattern view and the integrity detectors. */
export const normalise = (text: string): string =>
  text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Near-duplicate key for a remark: same words, any digits. "Pole 12 fixed" equals "pole 45, fixed". */
export const remarkKey = (text: string): string => normalise(text).replace(/\d+/g, "#");

export function shingles(text: string, size = 3): Set<string> {
  const words = normalise(text).split(" ").filter(Boolean);
  if (words.length <= size) return new Set([words.join(" ")]);
  const out = new Set<string>();
  for (let i = 0; i + size <= words.length; i++) out.add(words.slice(i, i + size).join(" "));
  return out;
}

export function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let shared = 0;
  for (const x of a) if (b.has(x)) shared++;
  return shared / (a.size + b.size - shared);
}

const FILLER = new Set(["this", "that", "there", "their", "they", "have", "been", "from", "with", "near", "since", "when", "very", "please", "some", "does", "still", "days", "weeks", "would", "about", "which", "also"]);
/** Do two people describe the same thing in their own words? The share of the shorter text's content words that the
 *  other one has too. Two texts that both name numbers (lane 7, pole 12) and share none are about different places. */
export function sameThing(a: string, b: string): number {
  const parts = (text: string) => { const all = normalise(text).split(" "); return { words: new Set(all.filter((w) => w.length >= 4 && !/^\d+$/.test(w) && !FILLER.has(w))), numbers: new Set(all.filter((w) => /^\d+$/.test(w))) }; };
  const [x, y] = [parts(a), parts(b)];
  if (x.numbers.size > 0 && y.numbers.size > 0 && x.numbers.isDisjointFrom(y.numbers)) return 0;
  const smaller = Math.min(x.words.size, y.words.size);
  return smaller < 3 ? 0 : x.words.intersection(y.words).size / smaller;
}

export const similarity = (a: string, b: string): number => jaccard(shingles(a), shingles(b));
