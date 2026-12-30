/** Decides how fine the 3D film is drawn. A slow computer gets a coarser picture instead of a slow one,
 *  and the still pictures if even the coarsest picture is too much for it. */
const FRAMES = 8;
const SLOW = 0.045, HOPELESS = 0.25;
const COARSER = [1, 0.7, 0.5] as const;

export function createPace(finest: number) {
  let ratio = finest, gaps: number[] = [];
  return {
    get ratio() { return ratio; },
    /** Takes the seconds since the last frame. "coarser" means `ratio` has changed. */
    tick(gap: number): "keep" | "coarser" | "give up" {
      gaps.push(gap);
      if (gaps.length < FRAMES) return "keep";
      // The middle one, not the average: a single hitch, for example while a picture loads, says nothing about the computer.
      const usual = gaps.sort((a, b) => a - b)[FRAMES >> 1]!;
      gaps = [];
      if (usual < SLOW) return "keep";
      const next = COARSER.find((r) => r < ratio);
      if (next !== undefined) { ratio = next; return "coarser"; }
      return usual < HOPELESS ? "keep" : "give up";
    },
  };
}
