import { CanvasTexture, LinearFilter } from "three";

/** The pane of the film in metres. It has the shape of the photograph behind it. */
export const WIDE = 5, HIGH = 3.75, THICK = 0.07;
/** Where the citizen's "no" hits the glass. */
export const HIT = [0.55, 0.35] as const;

export const GLASS_VERTEX = /* glsl */ `
  attribute vec3 aMiddle;   // middle of the shard this corner belongs to
  attribute float aDice;    // random 0-1, the same for a whole shard
  uniform float uCrack, uBurst;
  uniform vec2 uHit;
  varying vec3 vRest, vView;
  varying float vDice, vLoose;

  mat3 turn(vec3 a, float r) {
    float s = sin(r), c = cos(r), o = 1.0 - c;
    return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.x*a.z-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.x*a.z+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c);
  }
  void main() {
    vec2 way = aMiddle.xy - uHit;
    float far = length(way);
    // The crack runs outward from the hit, then the pieces near it leave first.
    float loose = smoothstep(0.0, 1.0, clamp(uCrack * 2.4 - far * 0.42, 0.0, 1.0));
    float t = clamp(uBurst * 1.55 - far * 0.17, 0.0, 1.0);
    float gone = 1.0 - pow(1.0 - t, 2.6);
    float r1 = fract(aDice * 17.31), r2 = fract(aDice * 43.77), r3 = fract(aDice * 91.13);
    vec3 axis = normalize(vec3(r1 - 0.5, r2 - 0.5, 0.35 * (r3 - 0.5)) + 0.0001);
    vec3 q = turn(axis, loose * 0.07 * (0.4 + r1) + gone * (0.9 + 2.3 * r2)) * ((position - aMiddle) * (1.0 - 0.014 * loose - 0.34 * gone));
    vec2 out2 = way / max(far, 0.2);
    // To the left the text is waiting, so the pieces keep a distance from it.
    float left = smoothstep(0.3, -1.6, aMiddle.x);
    vec3 fly = vec3(out2.x * mix(1.05, 0.12, left), out2.y * 0.95, 0.0) * (0.5 + 0.75 * r1) + vec3(0.0, 0.0, 0.4 + mix(3.6, 0.7, left) * r3);
    vec4 view = modelViewMatrix * vec4(aMiddle + q + fly * gone, 1.0);
    vRest = position;
    vView = view.xyz;
    vDice = aDice;
    vLoose = max(loose * 0.35, gone);
    gl_Position = projectionMatrix * view;
  }
`;

export const GLASS_FRAGMENT = /* glsl */ `
  uniform sampler2D uBehind, uInk, uWipeMap, uTouch;
  uniform vec2 uRes;
  uniform float uInkOn, uScan, uMarks, uProven, uLevels;
  uniform vec3 uTone, uNavy, uBrick, uTeal;
  varying vec3 vRest, vView;
  varying float vDice, vLoose;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  // What stands behind the glass was drawn a moment ago and copied from the screen, so it is already encoded.
  vec3 behind(vec2 at, float level) { return pow(textureLod(uBehind, clamp(at, 0.002, 0.998), level).rgb, vec3(2.2)); }

  void main() {
    vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
    vec3 eye = normalize(-vView);
    if (dot(n, eye) < 0.0) n = -n;
    vec3 rest = abs(normalize(cross(dFdx(vRest), dFdy(vRest))));
    float side = 1.0 - smoothstep(0.5, 0.9, rest.z);
    float fresnel = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 3.0);

    vec2 box = vec2(${WIDE.toFixed(2)}, ${HIGH.toFixed(2)});
    vec2 uv = vRest.xy / box + 0.5;
    vec2 near = box * 0.5 - abs(vRest.xy);
    float edge = min(near.x, near.y);
    float grain = noise(vRest.xy * 95.0) * 0.5 + noise(vRest.xy * 37.0) * 0.5;

    // Where the hand has been. The edge wanders a little, as a palm leaves it.
    vec2 smear = vec2(noise(vRest.xy * 2.2), noise(vRest.xy * 2.2 + 40.0)) - 0.5;
    float wiped = smoothstep(0.04, 0.80, texture2D(uWipeMap, uv + smear * 0.035).r);
    wiped = max(wiped, smoothstep(0.12, 0.62, texture2D(uTouch, uv).r) * step(0.0, edge));
    float film = smoothstep(0.45, 0.85, noise(vec2(vRest.x * 0.9 + vRest.y * 0.5, vRest.y * 4.0))) * 0.045 * wiped;
    float frost = clamp((1.0 - wiped) + film, 0.0, 1.0) * (1.0 - uProven);
    frost = mix(frost, mix(0.10, 0.42, frost) * (1.0 - uProven), vLoose);

    vec2 screen = gl_FragCoord.xy / uRes;
    vec2 bend = n.xy * (0.03 + 0.10 * vLoose) + (uv - 0.5) * 0.02 * smoothstep(0.3, 0.0, edge);
    vec3 clear = behind(screen - bend, max(vLoose * 1.5, frost * 5.0));
    vec2 jitter = (vec2(grain, noise(vRest.xy * 71.0 + 9.0)) - 0.5) * 0.022;
    float level = uLevels - 5.6;
    vec3 milky = (behind(screen - bend + jitter, level) + behind(screen - bend - jitter.yx * 1.6, level) + behind(screen - bend + vec2(0.012, -0.010), level) + behind(screen - bend - vec2(0.011, 0.013), level)) * 0.25;

    // Frost is white because the daylight on our side falls on it. What stands behind only shows as soft shapes.
    vec3 cold = milky * 0.95 + vec3(0.42, 0.485, 0.55) * (1.0 + 0.14 * uv.y) + (grain - 0.5) * 0.035;
    vec3 col = clear + uTeal * uProven * (0.10 * smoothstep(0.35, 0.0, edge) + fresnel * 0.4);
    col = mix(col, cold, frost * 0.985);

    // The lettering of the department, and what the audit marks while its light passes. Both are printed on the frost.
    vec2 ink = texture2D(uInk, uv).rg * frost * frost;
    float line = mix(1.06, -0.06, uScan);
    float passed = smoothstep(line - 0.004, line + 0.004, uv.y);
    float written = smoothstep(0.0, 0.10, uInkOn * 1.1 - uv.x);
    col = mix(col, uNavy, ink.r * written * 0.94);
    col = mix(col, uBrick, ink.g * passed * uMarks);
    float lit = step(0.0001, uScan) * step(uScan, 0.9999);
    col = mix(col, uTeal * 1.25, lit * min(1.0, exp(-abs(uv.y - line) * 190.0) * 0.95 + passed * exp(-(uv.y - line) * 9.0) * 0.26));

    // A rim in the colour of the state, the cut faces of the pieces, and two reflections that move with the glass.
    float rim = smoothstep(0.024, 0.016, edge);
    col = mix(col, uTone, rim * (1.0 - 0.75 * vLoose));
    float slant = vRest.x * 0.32 + vRest.y * 0.22 - n.x * 1.6 + n.y * 0.8;
    float sheen = smoothstep(0.16, 0.0, abs(slant - 0.42)) + 0.6 * smoothstep(0.05, 0.0, abs(slant - 0.68));
    col += sheen * (0.045 - 0.015 * uProven);
    // A loose piece is seen by its light and its cut edge, also in front of a white wall.
    col = mix(col, col * vec3(0.80, 0.90, 0.93), vLoose * 0.75);
    col += pow(max(0.0, dot(n, normalize(vec3(-0.45, 0.7, 0.55)))), 22.0) * 0.6 * vLoose;
    col = mix(col, mix(vec3(0.05, 0.25, 0.27), vec3(0.45, 0.66, 0.68), clamp(n.y * 0.5 + 0.5, 0.0, 1.0)), side * (0.25 + 0.6 * smoothstep(0.0, 0.3, vLoose)));

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function board(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d");
  if (!g) throw new Error("no 2d canvas");
  return [c, g];
}
function plain(c: HTMLCanvasElement): CanvasTexture {
  const t = new CanvasTexture(c);
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  return t;
}

/** Lettering on frosted glass, as on an office door. Red holds the words of the department, green the mark of the audit. */
export function paintInk(): CanvasTexture {
  const W = 1280, H = 960, X = 112, [c, g] = board(W, H);
  const font = (weight: number, size: number) => { g.font = `${weight} ${size}px "Public Sans", system-ui, sans-serif`; };
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "lighter";
  g.fillStyle = "#f00";
  g.textBaseline = "alphabetic";
  font(560, 46);
  g.fillText("Streetlight, pole 4521", X + 4, 372);
  font(720, 184);
  g.letterSpacing = "-6px";
  g.fillText("Case closed", X - 6, 548);
  g.letterSpacing = "0px";
  g.fillRect(X + 4, 604, W - 2 * X - 8, 4);
  font(560, 62);
  g.fillText("Remark: “Work done.”", X + 4, 694);
  const from = X + 4 + g.measureText("Remark: ").width, wide = g.measureText("“Work done.”").width;
  g.fillStyle = "#0f0";
  g.fillRect(from, 714, wide, 10);
  return plain(c);
}

/** The hand of the citizen: a soft print, pressed along a path across the pane. */
export function createWipe() {
  const W = 320, H = 240, STEPS = 150, SIZE = 104, [c, g] = board(W, H), [print, p] = board(SIZE, SIZE);
  const soft = p.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.2, SIZE / 2, SIZE / 2, SIZE / 2);
  for (let i = 0; i <= 8; i++) {
    const grey = Math.round(255 * (0.5 + 0.5 * Math.cos((Math.PI * i) / 8)));
    soft.addColorStop(i / 8, `rgb(${grey} ${grey} ${grey})`);
  }
  p.fillStyle = soft;
  p.fillRect(0, 0, SIZE, SIZE);
  const map = plain(c);
  let done = -1;
  return {
    map,
    /** `amount` runs from 0 to 1. Scrolling back frosts the pane again, so the picture is drawn from the start. */
    step(amount: number) {
      const n = Math.round(amount * STEPS);
      if (n === done) return;
      done = n;
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#000";
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = "lighten";
      for (let i = 0; i < n; i++) {
        const t = i / STEPS;
        g.drawImage(print, W * (0.5 + 0.36 * Math.cos(Math.PI * (0.15 + 4.4 * t))) - SIZE / 2, H * (0.2 + 0.6 * t + 0.03 * Math.sin(t * 40)) - SIZE / 2);
      }
      map.needsUpdate = true;
    },
  };
}

/** The visitor can wipe too: a trail that follows the pointer and slowly frosts over again. */
export function createTouch() {
  const W = 160, H = 120, [c, g] = board(W, H);
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  const map = plain(c);
  let alive = 0, last: [number, number] | null = null;
  return {
    map,
    /** `spot` is the place on the pane, 0 to 1 from the bottom left, or null when the pointer is elsewhere. */
    step(spot: { x: number; y: number } | null, dt: number): boolean {
      if (spot) {
        const next: [number, number] = [spot.x * W, (1 - spot.y) * H];
        const from = last ?? next, way = Math.hypot(next[0] - from[0], next[1] - from[1]);
        if (!last || way > 0.6) {
          for (let i = 0, n = Math.max(1, Math.ceil(way / 4)); i <= n; i++) {
            const x = from[0] + ((next[0] - from[0]) * i) / n, y = from[1] + ((next[1] - from[1]) * i) / n;
            const soft = g.createRadialGradient(x, y, 2, x, y, 17);
            soft.addColorStop(0, "rgba(255,255,255,.55)");
            soft.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = soft;
            g.fillRect(x - 17, y - 17, 34, 34);
          }
          alive = 6;
        }
        last = next;
      } else last = null;
      if (alive <= 0) return false;
      alive -= dt;
      g.fillStyle = alive <= 0 ? "#000" : `rgba(0,0,0,${1 - Math.exp(-dt * 0.75)})`;
      g.fillRect(0, 0, W, H);
      map.needsUpdate = true;
      return true;
    },
  };
}
