import {
  BoxGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Mesh, Object3D, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial, type Texture, Vector2, Vector3, type WebGLRenderer,
} from "three";
import type { Act, Room } from "@/components/film/act";
import { loadPictures } from "@/components/film/pictures";
import { type Shot, smooth } from "@/components/film/script";
import type { WallState } from "@/lib/services/public";
import { COLS, type Pane } from "./static-wall";

/** One pane is one real case. What you see through it is the point:
 *  proven is clear, unproven is frosted, rejected is cracked, open is tinted. */
const PANE_W = 1.24, PANE_H = 0.86, GAP = 0.075;
const LOOK: Record<WallState, [frost: number, crack: number, tint: number]> = { proven: [0, 0, 0], unproven: [1, 0, 0], rejected: [0, 1, 0], open: [0, 0, 1] };

const VERTEX = /* glsl */ `
  attribute vec3 aLook;
  attribute vec2 aSeed;   // x: random 0-1, y: when this pane swings shut
  attribute float aLift;  // 1 while the pointer is on it
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vLook;
  varying vec3 vNormal2;
  varying vec3 vView;
  varying float vSeed, vLift, vSide, vShown;

  void main() {
    float t = clamp((uTime - aSeed.y) / 1.1, 0.0, 1.0);
    float ease = 1.0 - pow(1.0 - t, 4.0);
    float turn = (1.0 - ease) * 1.48 + (aSeed.x - 0.5) * 0.09 - aLift * 0.24;
    float c = cos(turn), s = sin(turn);
    mat3 swing = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    vec3 p = swing * position;
    p.z += aLift * 0.3;
    vec4 world = instanceMatrix * vec4(p, 1.0);
    vec4 view = modelViewMatrix * world;
    vUv = uv;
    vLook = aLook;
    vSeed = aSeed.x;
    vLift = aLift;
    vSide = 1.0 - step(0.9, abs(normal.z));
    vShown = smoothstep(0.0, 0.25, t);
    vNormal2 = normalize(normalMatrix * mat3(instanceMatrix) * (swing * normal));
    vView = normalize(-view.xyz);
    gl_Position = projectionMatrix * view;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uSharp, uSoft;
  uniform vec2 uRes, uFit, uHeart, uDrift;
  uniform vec3 uProven, uUnproven, uBreach, uOpen;
  uniform float uFocus;   // 1 = only the unproven panes stay bright
  varying vec2 vUv;
  varying vec3 vLook;
  varying vec3 vNormal2;
  varying vec3 vView;
  varying float vSeed, vLift, vSide, vShown;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  vec2 city(vec2 s) { return (s - uHeart) * uFit + 0.5 + uDrift; }

  void main() {
    vec2 screen = gl_FragCoord.xy / uRes;
    float facing = clamp(dot(vNormal2, vView), 0.0, 1.0);
    float fresnel = pow(1.0 - facing, 3.0);
    vec2 box = vec2(${PANE_W.toFixed(3)}, ${PANE_H.toFixed(3)});
    vec2 p = vUv * box;
    vec2 near = min(p, box - p);
    float edge = min(near.x, near.y);
    float frost = vLook.x, crack = vLook.y, tint = vLook.z;

    // Glass bends what is behind it, most of all near the edge of the pane.
    vec2 bend = vNormal2.xy * 0.05 + (vUv - 0.5) * 0.02 * smoothstep(0.16, 0.0, edge);

    // A break starts at one point. Each shard bends the light its own way.
    vec2 hit = box * vec2(0.3 + 0.4 * vSeed, 0.35 + 0.3 * fract(vSeed * 7.3));
    vec2 q = p - hit;
    float far = length(q);
    float angle = atan(q.y, q.x) / 6.28318 + 0.5;
    float count = 7.0 + floor(vSeed * 4.0);
    float wobble = (noise(vec2(far * 5.0, vSeed * 40.0)) - 0.5) * 0.35;
    float slice = angle * count + wobble;
    float shard = floor(slice);
    float toRay = min(fract(slice), 1.0 - fract(slice)) * 6.28318 / count * far;
    float ringAt = 0.2 + 0.16 * hash(vec2(shard, vSeed * 91.0));
    float toRing = abs(far - ringAt - 0.05 * (fract(slice) - 0.5));
    float line = max(smoothstep(0.011, 0.002, toRay), smoothstep(0.009, 0.002, toRing) * 0.8) * crack;
    bend += crack * (vec2(hash(vec2(shard, vSeed)), hash(vec2(vSeed, shard + 3.0))) - 0.5) * 0.045;

    float grain = noise(p * 120.0 + vSeed * 57.0) * 0.5 + noise(p * 46.0 + vSeed * 13.0) * 0.5;
    vec3 clear = texture2D(uSharp, city(screen + bend)).rgb;
    vec2 scatter = (vec2(grain, noise(p * 83.0 + vSeed * 31.0)) - 0.5) * 0.012;
    vec3 milky = (texture2D(uSoft, city(screen + bend + scatter)).rgb + texture2D(uSoft, city(screen + bend - scatter.yx * 1.7)).rgb) * 0.5;

    // Clear glass has a green edge, like the cut edge of any thick pane.
    float thick = smoothstep(0.085, 0.0, edge);
    vec3 col = mix(clear, clear * vec3(0.62, 0.90, 0.86), thick * 0.7) + uProven * fresnel * 0.4;
    // Frost is white because daylight falls on it. The city only shows as soft patches of colour.
    vec3 white = milky * 0.92 + vec3(0.29, 0.335, 0.385) * (1.0 + 0.10 * vUv.y) + (grain - 0.5) * 0.05;
    col = mix(col, white, frost);
    col = mix(col, mix(clear, vec3(0.80, 0.62, 0.60), 0.22), crack);
    // Nobody has decided these yet, so their glass is tinted.
    col = mix(col, clear * vec3(0.11, 0.17, 0.27) + vec3(0.010, 0.026, 0.066), tint);
    col = mix(col, vec3(1.0), line * 0.92);
    col = mix(col, uBreach * 0.55, crack * smoothstep(0.022, 0.008, toRay) * (1.0 - line) * 0.5);

    // A rim in the colour of the state, and one soft reflection across the pane.
    vec3 tone = uProven * (1.0 - frost) * (1.0 - crack) * (1.0 - tint) + uUnproven * frost + uBreach * crack + uOpen * tint;
    float rim = smoothstep(0.034, 0.021, edge);
    col = mix(col, tone, rim * (0.8 + 0.2 * vLift));
    float sheen = smoothstep(0.16, 0.0, abs(vUv.x * 0.9 + vUv.y * 0.5 - 0.42 - vNormal2.x * 1.3 - uDrift.x * 9.0));
    col += sheen * 0.13 * (1.0 - frost * 0.6) * (1.0 - tint * 0.6);
    col = mix(col, mix(tone, vec3(0.55, 0.75, 0.75), 0.45), vSide);
    col = mix(col, vec3(0.89, 0.92, 0.95), uFocus * (1.0 - frost) * 0.84);

    gl_FragColor = vec4(col, vShown);
    #include <colorspace_fragment>
  }
`;

const BACK_VERTEX = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
/** The page: white, and a little cooler toward the ground. */
const BACK_FRAGMENT = /* glsl */ `varying vec2 vUv;
  void main() {
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;   // hides the steps of a pale gradient
    gl_FragColor = vec4(mix(vec3(0.900, 0.927, 0.953), vec3(1.0), smoothstep(0.0, 0.5, vUv.y)) + grain * 0.006, 1.0);
    #include <colorspace_fragment>
  }
`;
/** Every pane throws a soft shadow on the page behind it. */
const SHADE_VERTEX = /* glsl */ `attribute vec2 aSeed; uniform float uTime; varying vec2 vAt; varying float vShown;
  void main() { vAt = position.xy; vShown = smoothstep(0.25, 1.0, clamp((uTime - aSeed.y) / 1.1, 0.0, 1.0)); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.xy + vec2(0.10, -0.20), -0.55, 1.0); }`;
const SHADE_FRAGMENT = /* glsl */ `varying vec2 vAt; varying float vShown;
  void main() {
    float far = length(max(abs(vAt) - vec2(${(PANE_W * 0.42).toFixed(3)}, ${(PANE_H * 0.40).toFixed(3)}), 0.0));
    gl_FragColor = vec4(0.012, 0.036, 0.09, 0.30 * vShown * pow(1.0 - smoothstep(0.0, 0.42, far), 2.0));
    #include <colorspace_fragment>
  }
`;

/** Where the page keeps its text: the column is 1200 px wide with a margin of at least 24 px, and the text in it is 28rem (448 px) wide. */
export const textEnd = (w: number): number => (2 * (Math.max(24, (w - 1200) / 2) + 448 + 16)) / w - 1;
/** The opening of the wall in seconds. */
const OPENING = 3;
/** How close the camera gets to a pane before it passes through. */
const TOUCH = 0.5;

export type WallPictures = Record<"sharp" | "soft", Texture>;
/** A phone gets the small version of the photograph. */
export async function loadWall(small: boolean, signal: AbortSignal): Promise<WallPictures> {
  const name = small ? "city-small" : "city", all = await loadPictures([name, "city-soft"], signal);
  return { sharp: all[name], soft: all["city-soft"] };
}

export interface WallAct extends Act { update(panes: readonly Pane[]): void; pick(at: Vector2): number; hover(index: number): void; pane(index: number): Pane }

export function createWallAct(first: readonly Pane[], pictures: WallPictures): WallAct {
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.05, 100);
  const uniforms = {
    uSharp: { value: pictures.sharp }, uSoft: { value: pictures.soft }, uTime: { value: 0 }, uRes: { value: new Vector2(1, 1) }, uFit: { value: new Vector2(1, 1) }, uHeart: { value: new Vector2(0.5, 0.5) }, uDrift: { value: new Vector2() }, uFocus: { value: 0 },
    uProven: { value: new Color("#0d9488") }, uUnproven: { value: new Color("#bf8014") }, uBreach: { value: new Color("#b03a34") }, uOpen: { value: new Color("#7b8ba1") },
  };

  const back = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: BACK_VERTEX, fragmentShader: BACK_FRAGMENT, depthTest: false, depthWrite: false }));
  back.frustumCulled = false;
  back.renderOrder = -2;
  scene.add(back);

  let panes = [...first];
  const count = panes.length;
  const rows = Math.ceil(count / COLS);
  const geometry = new BoxGeometry(PANE_W, PANE_H, 0.05);
  const look = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const lift = new InstancedBufferAttribute(new Float32Array(count), 1).setUsage(DynamicDrawUsage);
  const seed = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
  const wall = new InstancedMesh(geometry, new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true }), count);
  const shade = new InstancedMesh(new PlaneGeometry(PANE_W * 1.7, PANE_H * 1.9), new ShaderMaterial({ uniforms: { uTime: uniforms.uTime }, vertexShader: SHADE_VERTEX, fragmentShader: SHADE_FRAGMENT, transparent: true, depthWrite: false }), count);
  shade.renderOrder = -1;
  shade.frustumCulled = false;
  const spot = new Object3D();
  panes.forEach((pane, i) => {
    // Read from left to right like a calendar: the newest cases stand nearest to you.
    const col = Math.floor(i / rows), row = i % rows;
    const x = (col - (COLS - 1) / 2) * (PANE_W + GAP);
    // A gentle curve, like the front of a tall building.
    spot.position.set(x, ((rows - 1) / 2 - row) * (PANE_H + GAP), -0.0085 * x * x);
    spot.rotation.set(0, 0.017 * x, 0);
    spot.updateMatrix();
    wall.setMatrixAt(i, spot.matrix);
    shade.setMatrixAt(i, spot.matrix);
    look.setXYZ(i, ...LOOK[pane.state]);
    const r = Math.abs(Math.sin((i + 1) * 12.9898) * 43758.5453) % 1;
    seed.setXY(i, r, 0.1 + (COLS - 1 - col) * 0.09 + row * 0.03 + r * 0.12);
  });
  geometry.setAttribute("aLook", look);
  geometry.setAttribute("aLift", lift);
  geometry.setAttribute("aSeed", seed);
  shade.geometry.setAttribute("aSeed", seed);
  wall.rotation.y = -0.5;
  wall.updateMatrixWorld();
  wall.computeBoundingSphere();
  wall.frustumCulled = false;
  wall.add(shade);
  scene.add(wall);

  /** The pane of this state that is nearest to a good place in the picture: the middle rows, right of the centre. */
  const door = (state: WallState) => {
    let best = 0, least = Infinity;
    panes.forEach((pane, i) => {
      const far = Math.hypot(Math.floor(i / rows) - 7.5, (i % rows) - (rows - 1) / 2) + (pane.state === state ? 0 : 1000);
      if (far < least) { least = far; best = i; }
    });
    wall.getMatrixAt(best, spot.matrix);
    spot.matrix.premultiply(wall.matrixWorld);
    return { at: new Vector3().setFromMatrixPosition(spot.matrix), out: new Vector3(0, 0, 1).transformDirection(spot.matrix) };
  };
  let doors = { unproven: door("unproven"), proven: door("proven") };

  const ray = new Raycaster();
  let hovered = -1, opened = 0, distance = 16;
  const shift = new Vector2();
  const corners = [0, rows - 1, count - rows, count - 1].flatMap((i) => [-1, 1].flatMap((side) => [-1, 1].map((end) => {
    wall.getMatrixAt(i, spot.matrix);
    return new Vector3(side * PANE_W * 0.5, end * PANE_H * 0.5, 0).applyMatrix4(spot.matrix).applyMatrix4(wall.matrixWorld);
  })));
  const at = new Vector3(), from = new Vector3(), aimed = new Vector3(), away = new Vector3();
  const span = () => {
    let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
    for (const c of corners) { at.copy(c).project(camera); left = Math.min(left, at.x); right = Math.max(right, at.x); low = Math.min(low, at.y); high = Math.max(high, at.y); }
    return { left, right, low, high };
  };
  /** `dive` 0 shows the whole wall, 1 is as close as possible to one pane. Each step gets nearer by the same
   *  share of the way, so the speed on the screen stays even. */
  const aim = (drift: Vector2, dive = 0, through: Shot["door"] = "unproven") => {
    from.set(-1.2 + drift.x * 0.6 * (1 - dive), drift.y * 0.4 * (1 - dive), distance);
    aimed.set(0, 0, 0);
    if (dive > 0) {
      const { at: pane, out } = doors[through];
      away.copy(from).sub(pane);
      const far = away.length();
      away.normalize().lerp(out, smooth(dive)).normalize();
      from.copy(pane).addScaledVector(away, far * (TOUCH / far) ** dive);
      aimed.lerp(pane, smooth(Math.min(1, dive * 1.35)));
    }
    camera.position.copy(from);
    camera.lookAt(aimed);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    // Slide the picture in the lens. Turning the camera instead would distort the near edge.
    camera.projectionMatrix.elements[8]! -= shift.x * (1 - dive);
    camera.projectionMatrix.elements[9]! -= shift.y * (1 - dive);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };
  const still = new Vector2();
  /** The photograph covers the part of the screen that belongs to the wall. When the camera dives into one pane, it grows to the whole screen. */
  let place: Room | null = null;
  const ART = 1.6;
  const frameCity = (dive: number) => {
    if (!place) return;
    const { width, height, left, right, bottom, top } = place, d = smooth(dive), mix = (a: number, b: number) => a + (b - a) * d;
    const wide = mix((right - left) / 2, 1), high = mix((top - bottom) / 2, 1);
    const across = Math.max(wide, (high * height * ART) / width) / 0.94;
    uniforms.uFit.value.set(1 / across, (height * ART) / (across * width));
    uniforms.uHeart.value.set(mix((left + right + 2) / 4, 0.5), mix((top + bottom + 2) / 4, 0.5));
  };

  return {
    scene, camera,
    /** On a wide screen the wall runs from the end of the text to the right edge, on a phone it fills the height above the text. */
    resize(room: Room) {
      place = { ...room };
      frameCity(0);
      uniforms.uRes.value.set(room.width * room.ratio, room.height * room.ratio);
      const wide = room.width / room.height;
      camera.aspect = wide;
      shift.set(0, 0);
      for (let i = 0; i < 12; i++) {
        aim(still);
        const s = span();
        distance *= Math.min(1.6, Math.max(0.7, room.wide ? (s.right - s.left) / (1.03 - room.left) : (s.high - s.low) / ((room.top - room.bottom) * 1.12)));
      }
      aim(still);
      const s = span();
      if (room.wide) shift.set(1.03 - s.right, 0);
      else shift.set(-(s.left + s.right) / 2, (room.top + room.bottom) / 2 - (s.high + s.low) / 2);
    },
    step({ shot, drift, now, k }) {
      frameCity(shot.dive);
      // The opening follows the clock on the wall, not the number of frames: a slow computer sees fewer steps, not a longer wait.
      opened ||= now;
      uniforms.uTime.value = Math.min(OPENING, (now - opened) / 1000);
      uniforms.uFocus.value = shot.focus;
      let moving = uniforms.uTime.value < OPENING;
      for (let i = 0; i < count; i++) {
        const goal = i === hovered ? 1 : 0, now = lift.getX(i);
        if (Math.abs(goal - now) > 0.004) { lift.setX(i, now + (goal - now) * k); moving = true; } else if (now !== goal) lift.setX(i, goal);
        const target = LOOK[panes[i]!.state];
        for (let j = 0; j < 3; j++) {
          const now = look.getComponent(i, j);
          if (Math.abs(target[j]! - now) > 0.004) { look.setComponent(i, j, now + (target[j]! - now) * k * 0.35); moving = true; }
        }
      }
      lift.needsUpdate = true;
      look.needsUpdate = true;
      aim(drift, shot.dive, shot.door);
      uniforms.uDrift.value.set(drift.x * 0.012, drift.y * 0.008);
      return moving;
    },
    async warm(renderer) {
      for (const t of Object.values(pictures)) renderer.initTexture(t);
      await renderer.compileAsync(scene, camera);
    },
    render(renderer: WebGLRenderer) { renderer.render(scene, camera); },
    pick(pointer) {
      ray.setFromCamera(pointer, camera);
      return ray.intersectObject(wall)[0]?.instanceId ?? -1;
    },
    hover(index) { hovered = index; },
    pane: (index) => panes[index]!,
    update(next) {
      if (next.length !== count) return;
      panes = [...next];
      doors = { unproven: door("unproven"), proven: door("proven") };
    },
    dispose() {
      wall.dispose();
      shade.dispose();
      for (const m of [wall, back, shade]) { m.geometry.dispose(); m.material.dispose(); }
      for (const t of Object.values(pictures)) t.dispose();
    },
  };
}
