import { describe, expect, it } from "vitest";
import { createPace } from "@/components/wall/pace";

const run = (finest: number, gap: number, frames: number) => {
  const pace = createPace(finest);
  return { pace, answers: Array.from({ length: frames }, () => pace.tick(gap)).filter((a) => a !== "keep") };
};

describe("how fine the 3D film is drawn", () => {
  it.each([["60 frames a second", 1 / 60], ["30 frames a second, as in battery saving", 1 / 30]])("stays at full quality at %s", (_, gap) => {
    const { pace, answers } = run(1.75, gap, 400);
    expect(answers).toEqual([]);
    expect(pace.ratio).toBe(1.75);
  });

  it("gets coarser in three steps on a slow computer, and then stays", () => {
    const { pace, answers } = run(1.75, 0.1, 400);
    expect(answers).toEqual(["coarser", "coarser", "coarser"]);
    expect(pace.ratio).toBe(0.5);
  });

  it("skips a step that would change nothing on an ordinary screen", () => {
    const { pace, answers } = run(1, 0.1, 8);
    expect(answers).toEqual(["coarser"]);
    expect(pace.ratio).toBe(0.7);
  });

  it("gives up only when the coarsest picture is still far too slow", () => {
    expect(run(1, 0.4, 24).answers).toEqual(["coarser", "coarser", "give up"]);
  });

  it("forgives one long pause", () => {
    const pace = createPace(1.75);
    expect(Array.from({ length: 8 }, (_, i) => pace.tick(i === 3 ? 0.2 : 1 / 60))).not.toContain("coarser");
  });
});
