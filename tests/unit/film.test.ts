import { describe, expect, it } from "vitest";
import { BEATS, flicker, shotAt, toBeat, toProgress, wordsAt } from "@/components/film/script";

const beats = Array.from({ length: 701 }, (_, i) => i / 100);

describe("the film on the home page", () => {
  it("maps scrolling to beats and back", () => {
    expect(toBeat(0)).toBe(0);
    expect(toBeat(1)).toBe(BEATS.length);
    expect(toBeat(-1)).toBe(0);
    for (const b of [0.5, 1.5, 3.25, 5.9]) expect(toBeat(toProgress(b))).toBeCloseTo(b, 6);
  });

  it("starts on the whole wall and ends on it", () => {
    expect(shotAt(0)).toMatchObject({ act: "wall", dive: 0, veil: 0, focus: 0 });
    expect(shotAt(7)).toMatchObject({ act: "wall", dive: 0, veil: 0, focus: 1 });
  });

  it("changes the scene only while the glass hides it", () => {
    let last = shotAt(0);
    for (const b of beats) {
      const now = shotAt(b);
      if (now.act !== last.act) expect(Math.min(now.veil, last.veil), `at ${b}`).toBeGreaterThan(0.85);
      last = now;
    }
  });

  it("tells the story in the right order: remark, audit, look, break, light, proof", () => {
    const first = (test: (s: ReturnType<typeof shotAt>) => boolean) => beats.find((b) => test(shotAt(b)))!;
    const order = [first((s) => s.ink > 0), first((s) => s.scan > 0), first((s) => s.wipe > 0), first((s) => s.crack > 0), first((s) => s.burst > 0), first((s) => s.lamp > 0), first((s) => s.proven > 0)];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(shotAt(3.9).lamp).toBe(0); // the citizen looks, and the lamp is still dark
    expect(shotAt(5.75)).toMatchObject({ burst: 0, lamp: 1, proven: 1 });
  });

  it("shows one text at a time, and every text fully at some point", () => {
    for (const b of beats) expect(BEATS.filter((_, i) => wordsAt(b, i) > 0.5).length, `at ${b}`).toBeLessThanOrEqual(1);
    BEATS.forEach((_, i) => expect(Math.max(...beats.map((b) => wordsAt(b, i)))).toBe(1));
  });

  it("keeps the light in range", () => {
    for (let x = -0.5; x < 1.5; x += 0.01) { expect(flicker(x)).toBeGreaterThanOrEqual(0); expect(flicker(x)).toBeLessThanOrEqual(1); }
  });
});
