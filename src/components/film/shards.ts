import { BufferAttribute, BufferGeometry } from "three";

type Point = readonly [x: number, y: number];
export interface Shard { corners: Point[]; middle: Point }

/** Cuts a pane the way glass breaks: rays run out from the hit, and rings cross them. The pieces fill the pane exactly. */
export function cutPane(wide: number, high: number, hit: Point, seed = 7): Shard[] {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const RAYS = 15, RINGS = [0.3, 0.72, 1.3, 2.1, 3.2, wide + high];
  const turns = Array.from({ length: RAYS }, (_, i) => ((i + 0.62 * random()) / RAYS) * Math.PI * 2);
  const nodes = RINGS.map((r, ring) => turns.map((a): Point => {
    const far = ring === RINGS.length - 1 ? r : r * (0.78 + 0.44 * random()), lean = a + (random() - 0.5) * 0.12;
    return [hit[0] + Math.cos(lean) * far, hit[1] + Math.sin(lean) * far];
  }));
  const shards: Shard[] = [];
  for (let ray = 0; ray < RAYS; ray++) {
    const next = (ray + 1) % RAYS;
    for (let ring = 0; ring < RINGS.length; ring++) {
      const outer = [nodes[ring]![ray]!, nodes[ring]![next]!];
      const corners = clip(ring === 0 ? [hit, ...outer] : [nodes[ring - 1]![ray]!, ...outer, nodes[ring - 1]![next]!], wide / 2, high / 2);
      if (corners.length < 3 || Math.abs(area(corners)) < 1e-5) continue;
      shards.push({ corners, middle: [mean(corners.map((c) => c[0])), mean(corners.map((c) => c[1]))] });
    }
  }
  return shards;
}
export const area = (p: readonly Point[]): number => p.reduce((sum, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]!; return sum + x * v - u * y; }, 0) / 2;
const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;

/** Keeps the part of a shape that lies inside the pane (Sutherland and Hodgman). */
function clip(shape: readonly Point[], w: number, h: number): Point[] {
  const sides: [axis: 0 | 1, sign: 1 | -1, limit: number][] = [[0, 1, w], [0, -1, w], [1, 1, h], [1, -1, h]];
  return sides.reduce<Point[]>((left, [axis, sign, limit]) => left.flatMap((b, i) => {
    const a = left[(i + left.length - 1) % left.length]!, da = limit - sign * a[axis], db = limit - sign * b[axis], t = da / (da - db);
    const cut: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return db >= 0 ? (da >= 0 ? [b] : [cut, b]) : da >= 0 ? [cut] : [];
  }), [...shape]);
}

/** The pieces as one shape. Every corner knows the middle of its piece and one random number for the whole piece. */
export function shardGeometry(shards: readonly Shard[], thick: number): BufferGeometry {
  const place: number[] = [], middle: number[] = [], dice: number[] = [], t = thick / 2;
  shards.forEach(({ corners, middle: [mx, my] }, index) => {
    const add = (...points: [x: number, y: number, z: number][]) => { for (const p of points) { place.push(...p); middle.push(mx, my, 0); dice.push((index * 0.61803 + 0.13) % 1); } };
    corners.forEach(([x, y], i) => {
      const [u, v] = corners[(i + 1) % corners.length]!, [a, b] = corners[0]!;
      if (i > 0 && i < corners.length - 1) { add([a, b, t], [x, y, t], [u, v, t]); add([a, b, -t], [u, v, -t], [x, y, -t]); }
      add([x, y, t], [x, y, -t], [u, v, t]);
      add([u, v, t], [x, y, -t], [u, v, -t]);
    });
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
  g.setAttribute("aMiddle", new BufferAttribute(new Float32Array(middle), 3));
  g.setAttribute("aDice", new BufferAttribute(new Float32Array(dice), 1));
  return g;
}
