import { describe, expect, it } from "vitest";
import { area, cutPane, shardGeometry } from "@/components/film/shards";

const WIDE = 5, HIGH = 3.75, HIT = [0.55, 0.35] as const;
const shards = cutPane(WIDE, HIGH, HIT);

describe("the broken pane of the film", () => {
  it("fills the whole pane, without a gap or an overlap", () => {
    expect(shards.length).toBeGreaterThan(40);
    expect(shards.reduce((sum, s) => sum + Math.abs(area(s.corners)), 0)).toBeCloseTo(WIDE * HIGH, 2);
  });
  it("keeps every piece inside the pane, with its middle inside too", () => {
    for (const { corners, middle } of shards) {
      for (const [x, y] of [...corners, middle]) {
        expect(Math.abs(x)).toBeLessThanOrEqual(WIDE / 2 + 1e-9);
        expect(Math.abs(y)).toBeLessThanOrEqual(HIGH / 2 + 1e-9);
      }
    }
  });
  it("breaks the same way every time, so scrolling back and forth shows the same pieces", () => {
    expect(cutPane(WIDE, HIGH, HIT)).toEqual(shards);
  });
  it("gives every corner a number for its piece and never an invalid position", () => {
    const g = shardGeometry(shards, 0.07), place = g.getAttribute("position"), middle = g.getAttribute("aMiddle"), dice = g.getAttribute("aDice");
    expect([middle.count, dice.count]).toEqual([place.count, place.count]);
    expect(place.count % 3).toBe(0);
    expect([...place.array, ...middle.array, ...dice.array].every(Number.isFinite)).toBe(true);
  });
});
