/** Decides how fine the 3D film is drawn. A slow computer gets a coarser picture instead of a slow one,
 *  and the still pictures if even the coarsest picture is too much for it. */
const FRAMES = 8;
const SLOW = 0.045, HOPELESS = 0.25;
const COARSER = [1, 0.7, 0.5] as const;

export function createPace(finest: number) {
  let ratio = finest, spent = 0, seen = 0;
  return {
    get ratio() { return ratio; },
    /** Takes the seconds since the last frame. "coarser" means `ratio` has changed. */
    tick(gap: number): "keep" | "coarser" | "give up" {
      spent += gap;
      if (++seen < FRAMES) return "keep";
      const mean = spent / seen;
      spent = seen = 0;
      if (mean < SLOW) return "keep";
      const next = COARSER.find((r) => r < ratio);
      if (next !== undefined) { ratio = next; return "coarser"; }
      return mean < HOPELESS ? "keep" : "give up";
    },
  };
}
