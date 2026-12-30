import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer } from "three";
import { createWallAct, textEnd, type WallPictures } from "@/components/wall/act";
import { createPace } from "@/components/wall/pace";
import type { Pane } from "@/components/wall/static-wall";
import type { Room } from "./act";
import { BEATS, shotAt } from "./script";
import type { LaneAct } from "./lane-act";

export interface Stage {
  /** Moves the film to this beat. It glides there unless `now` is set. */
  seek(beat: number, now?: boolean): void;
  update(panes: readonly Pane[]): void;
  resize(): void;
  dispose(): void;
}
interface Options {
  panes: readonly Pane[];
  pictures: WallPictures;
  /** Height of the header over the canvas, and on a phone the top edge of the text, both in pixels. */
  measure(): { head: number; text: number };
  onReady(): void;
  onBeat(beat: number): void;
  onHover(pane: Pane | null, x: number, y: number): void;
  onPick(pane: Pane): void;
  onLost(): void;
}

const VEIL_VERTEX = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** Milky glass right in front of the eye, while the camera passes through a pane. */
const VEIL_FRAGMENT = /* glsl */ `
  uniform float uVeil, uClear; varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec3 frost = mix(vec3(0.62, 0.68, 0.74), vec3(0.72, 0.77, 0.82), vUv.y);
    vec3 clear = mix(vec3(0.66, 0.80, 0.80), vec3(0.80, 0.89, 0.90), vUv.y);
    gl_FragColor = vec4(mix(frost, clear, uClear) + (hash(gl_FragCoord.xy) - 0.5) * 0.012, uVeil);
    #include <colorspace_fragment>
  }
`;

/** Plays the film on one canvas. It draws only while something moves: the scroll position, the pointer or the data. */
export function createStage(canvas: HTMLCanvasElement, o: Options): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const wall = createWallAct(o.panes, o.pictures);
  let lane: LaneAct | null = null, asked = false;
  const quit = new AbortController();

  const eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1), front = new Scene();
  const veil = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { uVeil: { value: 0 }, uClear: { value: 0 } }, vertexShader: VEIL_VERTEX, fragmentShader: VEIL_FRAGMENT, transparent: true, depthTest: false, depthWrite: false }));
  veil.frustumCulled = false;
  front.add(veil);

  const pointer = new Vector2(), drift = new Vector2(), room: Room = { width: 1, height: 1, ratio: 1, wide: true, left: -1, right: 1, bottom: -1, top: 1 };
  const pace = createPace(Math.min(devicePixelRatio, 1.75));
  let goal = 0, beat = 0, inside = false, onCanvas = false, hovered = -1, visible = true, awake = 0, last = 0, running = false, gone = false, warm = false;

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (width === 0 || height === 0) return;
    const ratio = Math.min(devicePixelRatio, pace.ratio), { head, text } = o.measure(), wide = width >= 900;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    Object.assign(room, { width, height, ratio, wide, left: wide ? textEnd(width) : -1, right: 1, top: 1 - (2 * head) / height, bottom: wide ? -1 : 1 - (2 * text) / height });
    wall.resize(room);
    lane?.resize(room);
    wake();
  };

  /** The lane is fetched after the wall has opened, or at once when somebody scrolls ahead. */
  const fetchLane = async () => {
    if (asked) return;
    asked = true;
    try {
      const { createLaneAct, loadLane } = await import("./lane-act");
      const pictures = await loadLane(quit.signal);
      if (gone) return Object.values(pictures).forEach((t) => t.dispose());
      const act = createLaneAct(pictures);
      act.resize(room);
      act.step({ shot: shotAt(1.5), drift, now: 0, dt: 0, k: 1 });
      await act.warm(renderer);
      if (gone) return act.dispose();
      lane = act;
      wake();
    } catch { if (!gone) o.onLost(); }
  };

  const frame = (ms: number) => {
    const gap = last ? (ms - last) / 1000 : 0;
    last = ms;
    const advice = gap > 0 ? pace.tick(gap) : "keep";
    if (advice === "give up") return o.onLost();
    if (advice === "coarser") resize();
    const dt = Math.min(0.1, gap || 0.016), k = 1 - Math.exp(-dt * 7);
    drift.lerp(pointer, k * 0.6);
    let moving = drift.distanceTo(pointer) > 0.002;
    beat += (goal - beat) * (1 - Math.exp(-dt * 11));
    if (Math.abs(goal - beat) < 0.0008) beat = goal; else moving = true;
    if (beat > 0.12) void fetchLane();

    // Until the lane has arrived, the camera waits in the milky glass.
    const shot = shotAt(beat), waiting = shot.act === "lane" && !lane, act = shot.act === "lane" && lane ? lane : wall;
    if (waiting) shot.dive = 1;
    if (act === wall) pick(shot.dive); else if (hovered >= 0) unhover();
    lane?.point(inside && onCanvas ? pointer : null);
    if (act.step({ shot, drift, now: ms, dt, k })) moving = true;
    act.render(renderer);
    const milk = waiting ? 1 : shot.veil;
    if (milk > 0.002) {
      veil.material.uniforms.uVeil!.value = milk;
      veil.material.uniforms.uClear!.value = shot.door === "proven" ? 1 : 0;
      renderer.autoClear = false;
      renderer.render(front, eye);
      renderer.autoClear = true;
    }
    o.onBeat(beat);
    if (moving || waiting) awake = ms;
    if (!visible || ms - awake > 400) { renderer.setAnimationLoop(null); running = false; }
  };
  function wake() {
    awake = performance.now();
    if (running || !visible || gone || !warm) return;
    running = true;
    last = 0;
    renderer.setAnimationLoop(frame);
  }

  const place = new Vector2();
  function unhover() { hovered = -1; wall.hover(-1); o.onHover(null, 0, 0); canvas.style.cursor = ""; }
  /** Text and buttons lie over the wall; a pane is only hit where nothing covers it, and only while the camera rests. */
  function pick(dive: number) {
    const next = inside && onCanvas && dive < 0.02 ? wall.pick(pointer) : -1;
    if (next < 0) { if (hovered >= 0) unhover(); return; }
    hovered = next;
    wall.hover(next);
    o.onHover(wall.pane(next), place.x, place.y);
    canvas.style.cursor = "pointer";
  }
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const r = canvas.getBoundingClientRect();
    inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    onCanvas = e.target === canvas;
    if (!inside) return leave();
    place.set(e.clientX - r.left, e.clientY - r.top);
    pointer.set((place.x / r.width) * 2 - 1, 1 - (place.y / r.height) * 2);
    wake();
  };
  const leave = () => { inside = false; pointer.set(0, 0); wake(); };
  const click = () => { if (hovered >= 0) o.onPick(wall.pane(hovered)); };
  const lost = (e: Event) => { e.preventDefault(); o.onLost(); };
  // A hidden tab draws nothing, which must not count as one very slow frame.
  const shown = () => { last = 0; };

  const sizes = new ResizeObserver(resize);
  const sight = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? true; if (visible) wake(); });
  sizes.observe(canvas);
  sight.observe(canvas);
  window.addEventListener("pointermove", move, { passive: true });
  document.addEventListener("pointerleave", leave);
  document.addEventListener("visibilitychange", shown);
  canvas.addEventListener("click", click);
  canvas.addEventListener("webglcontextlost", lost);
  void wall.warm(renderer).then(() => {
    if (gone) return;
    warm = true;
    resize();
    wall.step({ shot: shotAt(beat), drift, now: performance.now(), dt: 0, k: 0 });
    wall.render(renderer);
    o.onReady();
    wake();
  }).catch(() => { if (!gone) o.onLost(); });
  const later = window.setTimeout(() => void fetchLane(), 2500);

  return {
    seek(next, now) { goal = Math.min(BEATS.length, Math.max(0, next)); if (now) beat = goal; wake(); },
    update(panes) { wall.update(panes); wake(); },
    resize,
    dispose() {
      gone = true;
      quit.abort();
      window.clearTimeout(later);
      renderer.setAnimationLoop(null);
      sizes.disconnect();
      sight.disconnect();
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", shown);
      canvas.removeEventListener("click", click);
      canvas.removeEventListener("webglcontextlost", lost);
      wall.dispose();
      lane?.dispose();
      veil.geometry.dispose();
      veil.material.dispose();
      renderer.dispose();
    },
  };
}
