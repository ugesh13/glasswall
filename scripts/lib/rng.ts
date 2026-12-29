/** Seeded random numbers. Every case has its own stream, so editing one case never changes another. */
import { createHash } from "node:crypto";

export class Rng {
  private state: number;
  constructor(label: string) { this.state = createHash("sha256").update(`seed42:${label}`).digest().readUInt32LE(0); }
  /** Uniform in [0, 1). mulberry32. */
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  between(min: number, max: number): number { return min + this.next() * (max - min); }
  int(min: number, max: number): number { return Math.floor(this.between(min, max + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(items: readonly T[]): T { return items[Math.floor(this.next() * items.length)] as T; }
  weighted<T>(items: readonly (readonly [T, number])[]): T {
    let at = this.next() * items.reduce((s, [, w]) => s + w, 0);
    for (const [item, w] of items) if ((at -= w) < 0) return item;
    return items[items.length - 1]![0];
  }
  logNormal(median: number, sigma: number): number {
    const z = Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(2 * Math.PI * this.next());
    return median * Math.exp(sigma * z);
  }
  shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [out[i], out[j]] = [out[j] as T, out[i] as T]; }
    return out;
  }
}
