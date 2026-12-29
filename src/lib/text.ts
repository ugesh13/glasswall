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

export const similarity = (a: string, b: string): number => jaccard(shingles(a), shingles(b));
