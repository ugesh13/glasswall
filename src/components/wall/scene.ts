import {
  BoxGeometry, CanvasTexture, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, LinearFilter, Mesh, Object3D, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial,
  SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from "three";
import type { WallState } from "@/lib/services/public";
import { paintCity } from "./city";
import { createPace } from "./pace";
import { COLS, type Pane } from "./static-wall";

/** One pane is one real case. What you see through it is the point:
 *  proven is clear, unproven is frosted, rejected is cracked, open is dark. */
const PANE_W = 1.24, PANE_H = 0.86, GAP = 0.075;
const LOOK: Record<WallState, [frost: number, crack: number, dark: number]> = { proven: [0, 0, 0], unproven: [1, 0, 0], rejected: [0, 1, 0], open: [0, 0, 1] };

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
  uniform vec2 uRes, uFit, uDrift;
  uniform vec3 uProven, uUnproven, uBreach;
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
  vec2 city(vec2 s) { return (s - 0.5) * uFit + 0.5 + uDrift; }

  void main() {
    vec2 screen = gl_FragCoord.xy / uRes;
    float facing = clamp(dot(vNormal2, vView), 0.0, 1.0);
    float fresnel = pow(1.0 - facing, 3.0);
    vec2 box = vec2(${PANE_W.toFixed(3)}, ${PANE_H.toFixed(3)});
    vec2 p = vUv * box;
    vec2 near = min(p, box - p);
    float edge = min(near.x, near.y);
    float frost = vLook.x, crack = vLook.y, dark = vLook.z;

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

    vec3 col = clear * 1.45 + uProven * (0.03 + fresnel * 0.45);
    // Frost scatters light: soft blobs, an amber cast, and a milky veil that thins out toward the top.
    vec3 veil = uUnproven * (0.10 + 0.07 * (1.0 - vUv.y)) + vec3(0.045, 0.036, 0.026);
    col = mix(col, milky * vec3(1.55, 1.2, 0.8) + veil + (grain - 0.5) * 0.022, frost);
    col = mix(col, clear * 0.75 + uBreach * 0.075, crack);
    col = mix(col, clear * 0.16 + vec3(0.006, 0.010, 0.019), dark);
    col += (vec3(1.0, 0.72, 0.68) * 0.85 + uBreach * 0.3) * line;

    // A lit rim in the colour of the state, and one soft reflection across the pane.
    vec3 tone = uProven * (1.0 - frost) * (1.0 - crack) * (1.0 - dark) + uUnproven * frost + uBreach * crack + vec3(0.10, 0.15, 0.24) * dark;
    float rim = smoothstep(0.022, 0.004, edge);
    col = mix(col, tone * 0.95 + 0.03, rim * (0.55 + 0.4 * vLift));
    float sheen = smoothstep(0.16, 0.0, abs(vUv.x * 0.9 + vUv.y * 0.5 - 0.42 - vNormal2.x * 1.3 - uDrift.x * 9.0));
    col += sheen * 0.055 * (1.0 - frost * 0.6) * (1.0 - dark * 0.5);
    col = mix(col, tone * 0.6 + 0.05, vSide);
    col *= 1.0 + vLift * 0.35;

    gl_FragColor = vec4(col, vShown);
    #include <colorspace_fragment>
  }
`;

const BACK_VERTEX = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
const BACK_FRAGMENT = /* glsl */ `
  uniform sampler2D uSoft; uniform vec2 uFit, uDrift; varying vec2 vUv;
  void main() {
    vec3 col = texture2D(uSoft, (vUv - 0.5) * uFit + 0.5 + uDrift).rgb * 0.34;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export interface WallScene { update(panes: readonly Pane[]): void; dispose(): void }
interface Options { panes: readonly Pane[]; onReady(): void; onHover(pane: Pane | null, x: number, y: number): void; onPick(pane: Pane): void; onLost(): void }

/** Draws only while something moves: the opening, a pointer, or a change of data. */
export function createWall(canvas: HTMLCanvasElement, o: Options): WallScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 100);
  const { sharp, soft } = paintCity();
  const texture = (image: HTMLCanvasElement) => {
    const t = new CanvasTexture(image);
    t.colorSpace = SRGBColorSpace;
    t.minFilter = LinearFilter;
    t.generateMipmaps = false;
    return t;
  };
  const maps = [texture(sharp), texture(soft)] as const;
  const uniforms = {
    uSharp: { value: maps[0] }, uSoft: { value: maps[1] }, uTime: { value: 0 }, uRes: { value: new Vector2(1, 1) }, uFit: { value: new Vector2(1, 1) }, uDrift: { value: new Vector2() },
    uProven: { value: new Color("#2dd4bf") }, uUnproven: { value: new Color("#f59e0b") }, uBreach: { value: new Color("#ef4444") },
  };

  const back = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms, vertexShader: BACK_VERTEX, fragmentShader: BACK_FRAGMENT, depthTest: false, depthWrite: false }));
  back.frustumCulled = false;
  back.renderOrder = -1;
  scene.add(back);

  let panes = [...o.panes];
  const count = panes.length;
  const rows = Math.ceil(count / COLS);
  const geometry = new BoxGeometry(PANE_W, PANE_H, 0.05);
  const look = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const lift = new InstancedBufferAttribute(new Float32Array(count), 1).setUsage(DynamicDrawUsage);
  const seed = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
  const wall = new InstancedMesh(geometry, new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true }), count);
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
    look.setXYZ(i, ...LOOK[pane.state]);
    const r = Math.abs(Math.sin((i + 1) * 12.9898) * 43758.5453) % 1;
    seed.setXY(i, r, 0.1 + (COLS - 1 - col) * 0.09 + row * 0.03 + r * 0.12);
  });
  geometry.setAttribute("aLook", look);
  geometry.setAttribute("aLift", lift);
  geometry.setAttribute("aSeed", seed);
  wall.rotation.y = -0.5;
  wall.computeBoundingSphere();
  wall.frustumCulled = false;
  scene.add(wall);

  const pointer = new Vector2(0, 0), eased = new Vector2(0, 0), ray = new Raycaster();
  let hovered = -1, inside = false, visible = true, awake = 0, last = 0, opened = 0, running = false;
  const OPENING = 3;
  const pace = createPace(Math.min(devicePixelRatio, 1.75));

  /** The wall fills the screen from the end of the text column to the right edge, whatever the window's shape.
   *  The page's column is 1200 px wide with a margin of at least 24 px, and the text in it is 28rem (448 px) wide. */
  const RIGHT = 1.03;
  let left = -0.22;
  const textEnd = (w: number) => (2 * (Math.max(24, (w - 1200) / 2) + 448 + 16)) / w - 1;
  const corners = [0, rows - 1, count - rows, count - 1].flatMap((i) => [-1, 1].map((side) => {
    wall.getMatrixAt(i, spot.matrix);
    return new Vector3(side * PANE_W * 0.5, 0, 0).applyMatrix4(spot.matrix).applyEuler(wall.rotation);
  }));
  const at = new Vector3();
  let distance = 16;
  const span = () => {
    let min = Infinity, max = -Infinity;
    for (const c of corners) { const x = at.copy(c).project(camera).x; min = Math.min(min, x); max = Math.max(max, x); }
    return [min, max] as const;
  };
  const aim = () => {
    camera.position.set(-1.2 + eased.x * 0.6, eased.y * 0.4, distance);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  };
  const fit = () => {
    const [x, y] = [eased.x, eased.y];
    eased.set(0, 0);
    camera.updateProjectionMatrix();
    for (let i = 0; i < 12; i++) {
      aim();
      const [min, max] = span();
      distance *= Math.min(1.6, Math.max(0.7, (max - min) / (RIGHT - left)));
    }
    aim();
    // Slide the picture sideways in the lens. Turning the camera instead would distort the near edge.
    camera.projectionMatrix.elements[8] -= RIGHT - span()[1];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    eased.set(x, y);
  };
  const place = () => {
    aim();
    uniforms.uDrift.value.set(eased.x * 0.012, eased.y * 0.008);
  };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (w === 0 || h === 0) return;
    const dpr = Math.min(devicePixelRatio, pace.ratio);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w * dpr, h * dpr);
    const wide = w / h, art = 1.6;
    uniforms.uFit.value.set(wide > art ? 0.94 : (0.94 * wide) / art, wide > art ? (0.94 * art) / wide : 0.94);
    camera.aspect = wide;
    left = textEnd(w);
    fit();
    wake();
  };
  const pick = () => {
    if (!inside) return -1;
    ray.setFromCamera(pointer, camera);
    return ray.intersectObject(wall)[0]?.instanceId ?? -1;
  };

  const frame = (ms: number) => {
    const gap = last ? (ms - last) / 1000 : 0;
    last = ms;
    const advice = gap > 0 ? pace.tick(gap) : "keep";
    if (advice === "give up") return o.onLost();
    if (advice === "coarser") resize();
    // The opening follows the clock on the wall, not the number of frames: a slow computer sees fewer steps, not a longer wait.
    opened ||= ms;
    uniforms.uTime.value = Math.min(OPENING, (ms - opened) / 1000);
    const dt = Math.min(0.1, gap || 0.016);
    const k = 1 - Math.exp(-dt * 7);
    eased.lerp(pointer, k * 0.6);
    let moving = uniforms.uTime.value < OPENING || eased.distanceTo(pointer) > 0.002;
    for (let i = 0; i < count; i++) {
      const goal = i === hovered ? 1 : 0, at = lift.getX(i);
      if (Math.abs(goal - at) > 0.004) { lift.setX(i, at + (goal - at) * k); moving = true; } else if (at !== goal) lift.setX(i, goal);
      const target = LOOK[panes[i]!.state];
      for (let j = 0; j < 3; j++) {
        const now = look.getComponent(i, j);
        if (Math.abs(target[j]! - now) > 0.004) { look.setComponent(i, j, now + (target[j]! - now) * k * 0.35); moving = true; }
      }
    }
    lift.needsUpdate = true;
    look.needsUpdate = true;
    place();
    renderer.render(scene, camera);
    if (moving) awake = ms;
    if (!visible || ms - awake > 400) { renderer.setAnimationLoop(null); running = false; }
  };
  function wake() {
    awake = performance.now();
    if (running || !visible) return;
    running = true;
    last = 0;
    renderer.setAnimationLoop(frame);
  }

  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const r = canvas.getBoundingClientRect();
    inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) return leave();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    // Text and buttons lie over the wall; a pane is only hit where nothing covers it.
    const next = e.target === canvas ? pick() : -1;
    if (next !== hovered || next >= 0) o.onHover(next < 0 ? null : panes[next]!, e.clientX - r.left, e.clientY - r.top);
    hovered = next;
    canvas.style.cursor = next < 0 ? "" : "pointer";
    wake();
  };
  const leave = () => {
    inside = false;
    if (hovered >= 0) o.onHover(null, 0, 0);
    hovered = -1;
    pointer.set(0, 0);
    wake();
  };
  const click = () => { if (hovered >= 0) o.onPick(panes[hovered]!); };
  const lost = (e: Event) => { e.preventDefault(); o.onLost(); };

  // A hidden tab draws nothing, which must not count as one very slow frame.
  const shown = () => { last = 0; };
  const sizes = new ResizeObserver(resize);
  const sight = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? true; if (visible) wake(); });
  sizes.observe(canvas);
  sight.observe(canvas);
  window.addEventListener("pointermove", move, { passive: true });
  document.addEventListener("visibilitychange", shown);
  canvas.addEventListener("click", click);
  canvas.addEventListener("webglcontextlost", lost);
  resize();
  place();
  renderer.render(scene, camera);
  o.onReady();
  wake();

  return {
    update(next) { if (next.length === count) { panes = [...next]; wake(); } },
    dispose() {
      renderer.setAnimationLoop(null);
      sizes.disconnect();
      sight.disconnect();
      window.removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", shown);
      canvas.removeEventListener("click", click);
      canvas.removeEventListener("webglcontextlost", lost);
      wall.dispose();
      for (const m of [wall, back]) { m.geometry.dispose(); m.material.dispose(); }
      for (const t of maps) t.dispose();
      renderer.dispose();
    },
  };
}
