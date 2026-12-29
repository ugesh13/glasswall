/** Paints the night city behind the wall. Drawn in code, so there is no image to download or license. */
/** Drawn in these units, at twice the resolution. */
const W = 1024, H = 640, SCALE = 2;

function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = Math.round(height);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("no 2d canvas");
  return [c, ctx];
}

export function paintCity(): { sharp: HTMLCanvasElement; soft: HTMLCanvasElement } {
  const rnd = random(2027);
  const [sharp, g] = canvas(W * SCALE, H * SCALE);
  g.scale(SCALE, SCALE);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#0a1426");
  sky.addColorStop(0.35, "#16304c");
  sky.addColorStop(0.62, "#4d5f70");
  sky.addColorStop(0.74, "#8a6f52");
  sky.addColorStop(1, "#10151f");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // Three rows of buildings, the nearest one tallest and darkest.
  const lights: { x: number; y: number; r: number; tint: string }[] = [];
  const layers = [
    { base: 0.8, low: 0.2, tall: 0.62, wide: 30, body: "#2b3d54", lit: 0.4, win: 1.5 },
    { base: 0.9, low: 0.22, tall: 0.86, wide: 50, body: "#182640", lit: 0.38, win: 2.1 },
    { base: 1.02, low: 0.12, tall: 0.78, wide: 84, body: "#0c1626", lit: 0.34, win: 3 },
  ];
  for (const l of layers) {
    for (let x = -20; x < W; ) {
      const w = l.wide * (0.55 + rnd());
      const h = H * (l.low + (l.tall - l.low) * rnd() ** 1.7);
      const top = H * l.base - h;
      g.fillStyle = l.body;
      g.fillRect(x, top, w, H - top);
      const stepX = l.win * (2.2 + rnd()), stepY = l.win * (2.8 + rnd());
      const warm = rnd() > 0.28;
      for (let wy = top + stepY; wy < H * l.base; wy += stepY) {
        const floor = rnd() > 0.86 ? 0.9 : l.lit; // some floors work late
        for (let wx = x + stepX * 0.7; wx < x + w - l.win; wx += stepX) {
          if (rnd() > floor) continue;
          const tint = warm ? (rnd() > 0.25 ? "255,208,146" : "255,238,210") : rnd() > 0.3 ? "200,226,255" : "255,220,170";
          g.fillStyle = `rgba(${tint},${0.4 + rnd() * 0.6})`;
          g.fillRect(wx, wy, l.win, l.win * 1.35);
          if (rnd() < 0.07) lights.push({ x: wx, y: wy, r: 9 + rnd() * 15, tint });
        }
      }
      x += w + rnd() * 6;
    }
  }
  // Street lights.
  for (let i = 0; i < 90; i++) {
    const light = { x: rnd() * W, y: H * (0.88 + rnd() * 0.11), r: 2 + rnd() * 6, tint: rnd() > 0.25 ? "255,190,110" : "190,225,255" };
    glow(g, light, 0.9);
    lights.push({ ...light, r: light.r * 4 });
  }

  // Shrinking and stretching again is a blur that every browser can do. Then the lights go back in,
  // wide and faint, the way they look through frosted glass.
  let soft: HTMLCanvasElement = sharp;
  for (const w of [512, 128, 48, 96, 384]) {
    const [next, n] = canvas(w, w * (H / W));
    n.imageSmoothingEnabled = true;
    n.imageSmoothingQuality = "high";
    n.drawImage(soft, 0, 0, w, w * (H / W));
    soft = next;
  }
  const n = soft.getContext("2d")!;
  n.scale(384 / W, 384 / W);
  n.globalCompositeOperation = "lighter";
  for (const light of lights) glow(n, light, 0.3);
  return { sharp, soft };
}

function glow(g: CanvasRenderingContext2D, { x, y, r, tint }: { x: number; y: number; r: number; tint: string }, strength: number): void {
  const fill = g.createRadialGradient(x, y, 0, x, y, r);
  fill.addColorStop(0, `rgba(${tint},${strength})`);
  fill.addColorStop(0.55, `rgba(${tint},${strength * 0.6})`);
  fill.addColorStop(1, `rgba(${tint},0)`);
  g.fillStyle = fill;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
