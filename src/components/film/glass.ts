import { CanvasTexture, LinearFilter } from "three";

/** The pane of the film in metres, as blender/street.py cuts it. */
export const WIDE = 5, HIGH = 3.75, THICK = 0.07;
/** Where the citizen's "no" hits the glass. */
export const HIT = [0.55, 0.35] as const;
/** Middle of the word on the glass, and how far it leans. */
export const STAMP = ["0.0", "0.375"] as const, LEAN = 0.085;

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
  uniform float uInkOn, uScan, uMarks, uWipe, uProven, uLevels, uPress;
  uniform vec3 uTone;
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

    // The hand wipes along a path. Every spot of the map holds the moment at which the hand passes.
    float when = texture2D(uWipeMap, uv).r + (noise(vRest.xy * 5.0) - 0.5) * 0.05;
    float wiped = smoothstep(when, when + 0.05, uWipe) * (1.0 - smoothstep(0.88, 0.97, when));
    wiped = max(wiped, smoothstep(0.12, 0.62, texture2D(uTouch, uv).r) * step(0.0, edge));
    float streak = noise(vec2(vRest.x * 2.0, vRest.y * 46.0)) * 0.12 * wiped;
    float frost = clamp((1.0 - wiped) + streak, 0.0, 1.0) * (1.0 - uProven);
    frost = mix(frost, mix(0.16, 0.5, frost) * (1.0 - uProven), vLoose);

    vec2 screen = gl_FragCoord.xy / uRes;
    vec2 bend = n.xy * (0.03 + 0.10 * vLoose) + (uv - 0.5) * 0.02 * smoothstep(0.3, 0.0, edge);
    vec3 clear = behind(screen - bend, vLoose * 1.5);
    vec2 jitter = (vec2(grain, noise(vRest.xy * 71.0 + 9.0)) - 0.5) * 0.026;
    float level = uLevels - 5.3;
    vec3 milky = (behind(screen - bend + jitter, level) + behind(screen - bend - jitter.yx * 1.6, level) + behind(screen - bend + vec2(0.012, -0.010), level) + behind(screen - bend - vec2(0.011, 0.013), level)) * 0.25;

    vec3 amber = vec3(0.913, 0.342, 0.0033), teal = vec3(0.026, 0.658, 0.521);
    // Frost scatters what is behind it: soft lights, a pale veil that is thicker at the bottom, a breath of amber.
    vec3 veil = vec3(0.058, 0.064, 0.074) * (1.25 - 0.55 * uv.y) + amber * (0.020 + 0.075 * smoothstep(0.75, 0.0, edge)) * (1.0 - vLoose);
    vec3 cold = milky * vec3(2.9, 2.35, 1.85) + veil + (grain - 0.5) * 0.02;
    vec3 col = clear * mix(1.0, 1.06, uProven) + teal * uProven * (0.010 + 0.05 * smoothstep(0.6, 0.0, edge) + fresnel * 0.4);
    col = mix(col, cold, frost * 0.985);

    // The department's stamp, and what the audit marks while its light passes.
    vec2 ink = texture2D(uInk, uv).rg * frost;   // printed on the frost, so it goes when the frost goes
    float line = mix(1.06, -0.06, uScan);
    float passed = smoothstep(line - 0.004, line + 0.004, uv.y);
    col = mix(col, vec3(0.010, 0.008, 0.010), ink.r * uInkOn * frost * 0.92);
    col = mix(col, vec3(0.75, 0.035, 0.03), ink.g * passed * uMarks * frost);
    float lit = step(0.0001, uScan) * step(uScan, 0.9999);
    col += vec3(0.16, 0.40, 0.95) * lit * (exp(-abs(uv.y - line) * 130.0) * 1.5 + passed * exp(-(uv.y - line) * 11.0) * 0.16);

    // The shadow of the stamp, darker the closer it is.
    vec2 under = (vRest.xy - vec2(${STAMP[0]}, ${STAMP[1]})) / vec2(1.75, 0.95);
    col *= 1.0 - uPress * 0.62 * smoothstep(1.45 - 0.35 * uPress, 0.55, length(under));

    // A lit rim, the cut faces of the pieces, and two reflections that move with the glass.
    float rim = smoothstep(0.03, 0.006, edge);
    col = mix(col, uTone * 0.8 + 0.03, rim * 0.5);
    float slant = vRest.x * 0.32 + vRest.y * 0.22 - n.x * 1.6 + n.y * 0.8;
    float sheen = smoothstep(0.16, 0.0, abs(slant - 0.42)) + 0.6 * smoothstep(0.05, 0.0, abs(slant - 0.68));
    col += sheen * (0.035 + 0.02 * uProven);
    col += (fresnel * (uTone * 0.5 + 0.12) + pow(max(0.0, dot(n, normalize(vec3(-0.45, 0.7, 0.55)))), 22.0) * 0.5) * vLoose;
    col = mix(col, clear * 0.5 + uTone * 0.42 + 0.05, side * (0.35 + 0.65 * smoothstep(0.0, 0.3, vLoose)));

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

/** Red holds the stamp and the remark of the department, green holds the marks of the audit. */
export function paintInk(): CanvasTexture {
  const W = 1280, H = 960, [c, g] = board(W, H);
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "lighter";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.save();
  g.translate(W * 0.5, H * 0.4);
  g.rotate(-LEAN);
  g.fillStyle = g.strokeStyle = "#f00";
  g.font = "800 188px Inter, system-ui, sans-serif";
  g.fillText("CLOSED", 0, 8);
  const half = g.measureText("CLOSED").width / 2 + 54;
  g.lineWidth = 15;
  g.beginPath(); g.roundRect(-half, -138, half * 2, 276, 22); g.stroke();
  g.lineWidth = 5;
  g.beginPath(); g.roundRect(-half + 22, -116, half * 2 - 44, 232, 12); g.stroke();
  g.restore();
  // A rubber stamp never prints evenly.
  let seed = 9;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.globalCompositeOperation = "source-over";
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(0,0,0,${0.25 + random() * 0.6})`;
    g.beginPath();
    g.arc(W * (0.1 + 0.8 * random()), H * (0.18 + 0.44 * random()), 0.6 + random() ** 4 * 7, 0, 7);
    g.fill();
  }
  g.globalCompositeOperation = "lighter";
  g.fillStyle = "#f00";
  g.font = "700 64px 'JetBrains Mono', ui-monospace, monospace";
  g.fillText("Remark: “Work done.”", W * 0.5, H * 0.735);
  const total = g.measureText("Remark: “Work done.”").width, words = g.measureText("“Work done.”").width;
  const x = W * 0.5 + total / 2 - words / 2;
  g.strokeStyle = "#0f0";
  g.lineWidth = 9;
  g.lineCap = "round";
  g.beginPath(); g.ellipse(x, H * 0.735, words / 2 + 46, 74, -0.03, -2.2, 4.4); g.stroke();
  return plain(c);
}

/** The path of the hand. Grey is the moment of the wipe, white is never. */
export function paintWipe(): CanvasTexture {
  const W = 320, H = 240, STEPS = 130, [c, g] = board(W, H);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  g.lineCap = "round";
  g.lineWidth = 60;
  const at = (t: number): [number, number] => [W * (0.5 + 0.375 * Math.cos(Math.PI * (0.15 + 4.4 * t))), H * (0.17 + 0.66 * t + 0.03 * Math.sin(t * 40))];
  // Latest first: where the hand passes twice, the first time counts.
  for (let i = STEPS; i > 0; i--) {
    g.strokeStyle = `rgb(${Array(3).fill(Math.round((i / STEPS) * 0.8 * 255)).join(" ")})`;
    g.beginPath(); g.moveTo(...at((i - 1) / STEPS)); g.lineTo(...at(i / STEPS)); g.stroke();
  }
  return plain(c);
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
