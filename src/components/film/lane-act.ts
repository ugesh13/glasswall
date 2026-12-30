import {
  BoxGeometry, Color, FramebufferTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial, type Texture, Vector2, Vector3, type WebGLRenderer,
} from "three";
import type { Act, Room } from "./act";
import { createTouch, createWipe, GLASS_FRAGMENT, GLASS_VERTEX, HIGH, HIT, paintInk, THICK, WIDE } from "./glass";
import { loadPictures } from "./pictures";
import { ramp, smooth } from "./script";
import { cutPane, shardGeometry } from "./shards";

/** Distance from the camera to the pane. The lens adapts to the screen, so the picture keeps its depth on every shape. */
const FAR = 11;
const BOX = `vec2(${WIDE.toFixed(2)}, ${HIGH.toFixed(2)})`;

const FULL_VERTEX = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
/** The page itself is the wall that the window sits in. */
const WALL_FRAGMENT = /* glsl */ `varying vec2 vUv;
  void main() {
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;   // hides the steps of a pale gradient
    gl_FragColor = vec4(mix(vec3(0.900, 0.927, 0.953), vec3(1.0), smoothstep(0.0, 0.5, vUv.y)) + grain * 0.006, 1.0);
    #include <colorspace_fragment>
  }`;

const PLACE_VERTEX = /* glsl */ `varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** The shadow of the window on the wall. */
const SHADE_FRAGMENT = /* glsl */ `varying vec3 vAt;
  void main() {
    vec2 q = abs(vAt.xy + vec2(0.0, 0.16)) - ${BOX} * 0.5;
    float far = length(max(q, 0.0));
    gl_FragColor = vec4(0.006, 0.022, 0.065, 0.30 * pow(1.0 - smoothstep(0.0, 0.8, far), 2.4));
    #include <colorspace_fragment>
  }`;
/** The photograph behind the window. A lane is a corridor, so every spot of it has a known depth: far at the point where
 *  the road vanishes, near at the edges. That is enough to move through it a little. */
const VIEW_FRAGMENT = /* glsl */ `
  uniform sampler2D uDusk, uLamp; uniform vec3 uEye; uniform float uOn, uFree, uWalk; varying vec3 vAt;
  const vec2 END = vec2(0.471, 0.426);
  float closeness(vec2 at) {
    float low = (END.y - at.y) / 0.43, aside = abs(at.x - END.x) / 0.53, high = (at.y - END.y) / 0.9;
    return smoothstep(0.0, 1.0, clamp(max(max(low, aside), high * 0.55), 0.0, 1.0));
  }
  void main() {
    vec3 look = vAt - uEye;
    vec2 lean = look.xy / max(0.1, -look.z);
    vec2 at = vAt.xy / ${BOX} + 0.5;
    for (int i = 0; i < 2; i++) {
      float depth = mix(5.5, 0.25, closeness(at)) * uFree;
      at = 0.5 + (vAt.xy + lean * depth) / (${BOX} * (1.0 + depth / ${FAR.toFixed(1)})) * 0.955;
    }
    at = END + (at - END) * (1.0 - uWalk * (0.05 + 0.10 * closeness(at)));
    gl_FragColor = vec4(texture2D(uDusk, at).rgb * 1.18 + texture2D(uLamp, at).rgb * 1.2 * uOn, 1.0);
    #include <colorspace_fragment>
  }`;
/** Painted metal, lit from the upper left. */
const FRAME_VERTEX = /* glsl */ `varying vec3 vN; void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAME_FRAGMENT = /* glsl */ `uniform vec3 uColor; varying vec3 vN;
  void main() { gl_FragColor = vec4(uColor * (0.55 + 0.75 * max(0.0, dot(normalize(vN), normalize(vec3(-0.4, 0.8, 0.6))))) + 0.012, 1.0);
    #include <colorspace_fragment>
  }`;

export type LanePictures = Record<"lane-dusk" | "lane-lamp", Texture>;
export const loadLane = (signal: AbortSignal): Promise<LanePictures> => loadPictures(["lane-dusk", "lane-lamp"], signal);

export interface LaneAct extends Act {
  point(at: Vector2 | null): void;
}

export function createLaneAct(pictures: LanePictures): LaneAct {
  const scene = new Scene(), front = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 80);
  const proven = { value: 0 }, tone = { value: new Color() }, res = { value: new Vector2(1, 1) };
  const NAVY = new Color("#142b49"), OCHRE = new Color("#bf8014"), BRICK = new Color("#b03a34"), TEAL = new Color("#0d9488");

  const wall = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: FULL_VERTEX, fragmentShader: WALL_FRAGMENT, depthTest: false, depthWrite: false }));
  wall.frustumCulled = false;
  wall.renderOrder = -2;
  const shade = new Mesh(new PlaneGeometry(WIDE + 2.4, HIGH + 2.4), new ShaderMaterial({ vertexShader: PLACE_VERTEX, fragmentShader: SHADE_FRAGMENT, transparent: true, depthWrite: false }));
  shade.position.z = -0.2;
  const view = new Mesh(new PlaneGeometry(WIDE, HIGH), new ShaderMaterial({ uniforms: { uDusk: { value: pictures["lane-dusk"] }, uLamp: { value: pictures["lane-lamp"] }, uEye: { value: new Vector3() }, uOn: { value: 0 }, uFree: { value: 0 }, uWalk: { value: 0 } }, vertexShader: PLACE_VERTEX, fragmentShader: VIEW_FRAGMENT }));
  view.position.z = -0.12;
  scene.add(wall, shade, view);

  // The pane in front of it. Whole, it is one box; broken, it is a set of pieces.
  let behind = new FramebufferTexture(4, 4);
  const touch = createTouch(), ink = paintInk(), wipe = createWipe();
  const glass = new ShaderMaterial({
    uniforms: {
      uBehind: { value: behind }, uInk: { value: ink }, uWipeMap: { value: wipe.map }, uTouch: { value: touch.map }, uRes: res, uHit: { value: new Vector2(...HIT) }, uLevels: { value: 10 },
      uInkOn: { value: 0 }, uScan: { value: 0 }, uMarks: { value: 0 }, uCrack: { value: 0 }, uBurst: { value: 0 }, uProven: proven, uTone: tone, uNavy: { value: NAVY }, uBrick: { value: BRICK }, uTeal: { value: TEAL },
    },
    vertexShader: GLASS_VERTEX, fragmentShader: GLASS_FRAGMENT,
  });
  const whole = new Mesh(new BoxGeometry(WIDE, HIGH, THICK), glass), broken = new Mesh(shardGeometry(cutPane(WIDE, HIGH, HIT), THICK), glass);
  broken.frustumCulled = false;
  const frameLook = new ShaderMaterial({ uniforms: { uColor: { value: NAVY } }, vertexShader: FRAME_VERTEX, fragmentShader: FRAME_FRAGMENT });
  const bar = 0.05;
  const frame = ([[WIDE + 2 * bar, bar, 0, (HIGH + bar) / 2], [WIDE + 2 * bar, bar, 0, -(HIGH + bar) / 2], [bar, HIGH, (WIDE + bar) / 2, 0], [bar, HIGH, -(WIDE + bar) / 2, 0]] as const).map(([w, h, x, y]) => {
    const m = new Mesh(new BoxGeometry(w, h, 0.26), frameLook);
    m.position.set(x, y, -0.02);
    return m;
  });
  const casement = new Group();
  casement.add(...frame);
  scene.add(casement);
  front.add(whole, broken);

  const shift = new Vector2(), ray = new Raycaster(), hit = new Vector3();
  let near = 3, at: Vector2 | null = null, spot: { x: number; y: number } | null = null;

  return {
    scene, camera,
    resize(room: Room) {
      const wide = room.width / room.height, across = (room.right - room.left) / 2, tall = (room.top - room.bottom) / 2;
      const lens = Math.max(WIDE / (2 * across * wide * FAR * 0.86), HIGH / (2 * tall * FAR * 0.8));
      camera.fov = (Math.atan(lens) * 360) / Math.PI;
      camera.aspect = wide;
      near = 0.62 * Math.min(WIDE / 2 / (lens * wide), HIGH / 2 / lens);
      shift.set((room.left + room.right) / 2, (room.top + room.bottom) / 2);
      const w = Math.floor(room.width * room.ratio), h = Math.floor(room.height * room.ratio);
      res.value.set(w, h);
      behind.dispose();
      behind = new FramebufferTexture(w, h);
      behind.generateMipmaps = true;
      behind.minFilter = LinearMipmapLinearFilter;
      behind.magFilter = LinearFilter;
      glass.uniforms.uBehind!.value = behind;
      glass.uniforms.uLevels!.value = Math.log2(Math.max(w, h));
    },
    step({ shot, drift, dt }) {
      const u = glass.uniforms, v = view.material.uniforms, free = 1 - shot.near;
      proven.value = shot.proven;
      u.uInkOn!.value = smooth(shot.ink);
      wipe.step(shot.wipe);
      u.uScan!.value = shot.scan;
      u.uMarks!.value = shot.scan > 0 ? 1 : 0;
      u.uCrack!.value = shot.crack * (shot.proven > 0 ? 1 - ramp(shot.proven, 0, 0.5) : 1);
      u.uBurst!.value = shot.burst;
      const solid = u.uCrack!.value === 0 && shot.burst === 0;
      whole.visible = solid;
      broken.visible = !solid;
      tone.value.copy(OCHRE).lerp(BRICK, shot.crack).lerp(TEAL, shot.proven);

      const away = FAR * (near / FAR) ** shot.near * (1 - 0.08 * smooth(shot.wipe) * free * (1 - shot.proven));
      camera.position.set(drift.x * 0.85 * free, drift.y * 0.5 * free, away);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8]! -= shift.x * free;
      camera.projectionMatrix.elements[9]! -= shift.y * free;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      (v.uEye!.value as Vector3).copy(camera.position).sub(view.position);
      v.uOn!.value = shot.lamp;
      v.uFree!.value = free;
      v.uWalk!.value = shot.walk * free;

      // Which spot of the pane is under the pointer? Frost can be wiped there until the glass breaks.
      spot = null;
      if (at && shot.near < 0.3 && shot.crack === 0 && shot.proven === 0) {
        ray.setFromCamera(at, camera);
        const { origin, direction } = ray.ray, t = -origin.z / direction.z;
        hit.copy(origin).addScaledVector(direction, t);
        const x = hit.x / WIDE + 0.5, y = hit.y / HIGH + 0.5;
        if (x > 0 && x < 1 && y > 0 && y < 1) spot = { x, y };
      }
      return touch.step(spot, dt);
    },
    render(renderer: WebGLRenderer) {
      renderer.render(scene, camera);
      renderer.copyFramebufferToTexture(behind);
      // three.js copies the picture but leaves its smaller, blurred versions empty. The frost needs them.
      const gl = renderer.getContext();
      renderer.state.bindTexture(gl.TEXTURE_2D, (renderer.properties.get(behind) as { __webglTexture: WebGLTexture }).__webglTexture);
      gl.generateMipmap(gl.TEXTURE_2D);
      renderer.state.unbindTexture();
      renderer.autoClear = false;
      renderer.render(front, camera);
      renderer.autoClear = true;
    },
    point(next) { at = next; },
    async warm(renderer) {
      for (const t of [...Object.values(pictures), touch.map, ink, wipe.map]) renderer.initTexture(t);
      const hidden = [whole, broken].filter((m) => !m.visible);
      for (const m of hidden) m.visible = true;
      await Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(front, camera)]);
      for (const m of hidden) m.visible = false;
    },
    dispose() {
      for (const s of [scene, front]) s.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } });
      for (const t of [...Object.values(pictures), behind, touch.map, ink, wipe.map]) t.dispose();
    },
  };
}
