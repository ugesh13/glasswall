import {
  AdditiveBlending, BoxGeometry, type BufferGeometry, Color, ConeGeometry, DoubleSide, FramebufferTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, Raycaster, Scene,
  ShaderMaterial, SRGBColorSpace, type Texture, TextureLoader, Vector2, Vector3, type WebGLRenderer,
} from "three";
import type { Act, Room } from "./act";
import { createTouch, GLASS_FRAGMENT, GLASS_VERTEX, HIGH, HIT, LEAN, paintInk, paintWipe, STAMP, THICK, WIDE } from "./glass";
import { readModel } from "./model";
import { ramp, smooth } from "./script";

/** Distance from the camera to the pane. The lens adapts to the screen, so the picture keeps its depth on every shape. */
const FAR = 11;
/** The lamp, in the street's own axes (blender/street.py: LAMP). */
const LAMP = new Vector3(0.13, 4.4, 1.0);

/** The moment within the stamp's way at which it touches the glass. In the script the ink appears at the same moment. */
export const HITS = (1.56 - 1.36) / (1.82 - 1.36);

const STREET_VERTEX = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** Blender baked the light twice: the night without the lamp, and what the lamp adds. */
const STREET_FRAGMENT = /* glsl */ `
  uniform sampler2D uNight, uLamp; uniform float uOn; varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(texture2D(uNight, vUv).rgb * 1.55 + texture2D(uLamp, vUv).rgb * 1.25 * uOn, 1.0);
    #include <colorspace_fragment>
  }
`;
const PLAIN_VERTEX = /* glsl */ `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const PLAIN_FRAGMENT = /* glsl */ `uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0);
  #include <colorspace_fragment>
}`;
const SKY_VERTEX = /* glsl */ `varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
const SKY_FRAGMENT = /* glsl */ `
  uniform sampler2D uCity; uniform vec2 uHeart, uDrift; uniform float uAspect, uOn, uProven; varying vec2 vAt;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 d = (vAt - uHeart) * vec2(uAspect, 1.0);
    float r = length(d);
    vec3 col = mix(vec3(0.021, 0.042, 0.092), vec3(0.0021, 0.0037, 0.0086), smoothstep(0.0, 1.7, r));
    // The same city as behind the wall, far away and out of focus.
    vec2 at = (vAt * vec2(min(1.0, uAspect / 1.6), min(1.0, 1.6 / uAspect)) * 0.40) + 0.5 + vec2(0.03, 0.07) + uDrift;
    col += texture2D(uCity, at).rgb * 0.30 * smoothstep(1.9, 0.5, r);
    col += vec3(0.060, 0.030, 0.010) * uOn * exp(-r * 3.2) + vec3(0.0, 0.016, 0.014) * uProven * exp(-r * 1.6);
    col += (hash(gl_FragCoord.xy) - 0.5) * 0.0016;   // hides the steps in a dark gradient
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;
const BEAM_VERTEX = /* glsl */ `varying float vDown; varying vec3 vN, vV;
  void main() { vDown = 1.0 - uv.y; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }`;
const BEAM_FRAGMENT = /* glsl */ `uniform float uOn; varying float vDown; varying vec3 vN, vV;
  void main() { float soft = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(vec3(1.0, 0.72, 0.42) * soft * pow(1.0 - vDown, 1.7) * 0.34 * uOn, 1.0); }`;
const GLOW_VERTEX = /* glsl */ `varying vec2 vAt; void main() { vAt = position.xy * 2.0; vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * 3.4; v.z += 0.3; gl_Position = projectionMatrix * v; }`;
const GLOW_FRAGMENT = /* glsl */ `uniform float uOn; varying vec2 vAt;
  void main() { float r = length(vAt); gl_FragColor = vec4(vec3(1.0, 0.76, 0.46) * (exp(-r * 7.0) * 0.85 + exp(-r * 2.6) * 0.16) * smoothstep(1.0, 0.5, r) * uOn, 1.0); }`;

const STAMP_VERTEX = /* glsl */ `attribute vec3 aTint; varying vec3 vTint, vN, vV;
  void main() { vTint = aTint; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }`;
/** Lit like the pictures from blender/objects.py: warm from the front left, teal from behind on the right. */
const STAMP_FRAGMENT = /* glsl */ `varying vec3 vTint, vN, vV;
  void main() {
    vec3 n = normalize(vN), v = normalize(vV), sun = normalize(vec3(-0.55, 0.75, 0.6)), side = normalize(vec3(0.95, 0.15, -0.1));
    float edge = pow(1.0 - max(0.0, dot(n, v)), 2.5);
    vec3 col = vTint * (vec3(1.0, 0.9, 0.78) * max(0.0, dot(n, sun)) * 1.5 + vec3(0.10, 0.15, 0.28) * (1.4 + n.y));
    col += vec3(0.10, 0.75, 0.62) * pow(max(0.0, dot(n, side)), 2.0) * 0.32 + vec3(0.35, 0.48, 0.75) * edge * 0.30;
    col += vec3(1.0, 0.9, 0.75) * pow(max(0.0, dot(n, normalize(sun + v))), 46.0) * 0.55;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export interface StreetFiles { model: ArrayBuffer; stamp: ArrayBuffer; night: Texture; lamp: Texture }

/** Fetches the street that Blender made. */
export async function loadStreet(signal: AbortSignal): Promise<StreetFiles> {
  // Connections break often on mobile networks. One lost file must not cost the visitor the whole film.
  const twice = async <T>(load: () => Promise<T>): Promise<T> => {
    try { return await load(); } catch (e) {
      if (signal.aborted) throw e;
      await new Promise((done) => setTimeout(done, 500));
      signal.throwIfAborted();
      return load();
    }
  };
  const pictures = new TextureLoader();
  const picture = (url: string) => twice(async () => {
    const t = await pictures.loadAsync(url);
    t.colorSpace = SRGBColorSpace;
    t.flipY = false;
    t.anisotropy = 4;
    return t;
  });
  const file = (url: string) => twice(async () => {
    const answer = await fetch(url, { signal });
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
    return answer.arrayBuffer();
  });
  const [model, stamp, night, lamp] = await Promise.all([file("/film/street.glb"), file("/film/stamp.glb"), picture("/film/street-night.webp"), picture("/film/street-lamp.webp")]);
  return { model, stamp, night, lamp };
}

export interface StreetAct extends Act {
  point(at: Vector2 | null): void;
  /** Sends pictures and shaders to the graphics card ahead of time, so the first frame does not stall. */
  warm(renderer: WebGLRenderer): Promise<void>;
}

/** `city` is the blurred night city that the wall act has painted; the wall act also disposes of it. */
export function createStreetAct(files: StreetFiles, city: Texture): StreetAct {
  const scene = new Scene(), front = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 80);
  const shapes = new Map([...readModel(files.model), ...readModel(files.stamp)]);
  const shape = (name: string): BufferGeometry => {
    const s = shapes.get(name);
    if (!s) throw new Error(`the model has no ${name}`);
    return s;
  };
  const on = { value: 0 }, proven = { value: 0 }, tone = { value: new Color() }, res = { value: new Vector2(1, 1) };

  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { uCity: { value: city }, uHeart: { value: new Vector2() }, uDrift: { value: new Vector2() }, uAspect: { value: 1 }, uOn: on, uProven: proven }, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, depthTest: false, depthWrite: false }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;

  // The street stands on a turntable that leans toward the viewer.
  const table = new Group(), street = new Group();
  table.position.set(0.1, -1.78, -5.3);
  table.rotation.x = 0.2;
  table.scale.setScalar(0.86);
  table.add(street);
  const led = new Mesh(shape("led"), new ShaderMaterial({ uniforms: { uColor: { value: new Color() } }, vertexShader: PLAIN_VERTEX, fragmentShader: PLAIN_FRAGMENT }));
  const beam = new Mesh(new ConeGeometry(2.1, 4.3, 40, 1, true), new ShaderMaterial({ uniforms: { uOn: on }, vertexShader: BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT, blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide }));
  beam.position.copy(LAMP).add(new Vector3(0, -2.15, 0));
  const glow = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms: { uOn: on }, vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT, blending: AdditiveBlending, transparent: true, depthWrite: false }));
  glow.position.copy(LAMP);
  glow.frustumCulled = false;
  const town = new Mesh(shape("street"), new ShaderMaterial({ uniforms: { uNight: { value: files.night }, uLamp: { value: files.lamp }, uOn: on }, vertexShader: STREET_VERTEX, fragmentShader: STREET_FRAGMENT }));
  street.add(town, led, beam, glow);
  scene.add(sky, table);

  // The pane in front of it. Whole, it is one box; broken, it is the shards that Blender cut.
  let behind = new FramebufferTexture(4, 4);
  const touch = createTouch(), ink = paintInk(), wipe = paintWipe();
  const glass = new ShaderMaterial({
    uniforms: {
      uBehind: { value: behind }, uInk: { value: ink }, uWipeMap: { value: wipe }, uTouch: { value: touch.map }, uRes: res, uHit: { value: new Vector2(...HIT) }, uLevels: { value: 10 },
      uInkOn: { value: 0 }, uScan: { value: 0 }, uMarks: { value: 0 }, uWipe: { value: 0 }, uCrack: { value: 0 }, uBurst: { value: 0 }, uPress: { value: 0 }, uProven: proven, uTone: tone,
    },
    vertexShader: GLASS_VERTEX, fragmentShader: GLASS_FRAGMENT,
  });
  const whole = new Mesh(new BoxGeometry(WIDE, HIGH, THICK), glass), broken = new Mesh(shape("shards"), glass);
  broken.frustumCulled = false;
  const frameLook = new ShaderMaterial({ uniforms: { uColor: tone }, vertexShader: PLAIN_VERTEX, fragmentShader: PLAIN_FRAGMENT });
  const bar = 0.035;
  const frame = ([[WIDE + 2 * bar, bar, 0, (HIGH + bar) / 2], [WIDE + 2 * bar, bar, 0, -(HIGH + bar) / 2], [bar, HIGH, (WIDE + bar) / 2, 0], [bar, HIGH, -(WIDE + bar) / 2, 0]] as const).map(([w, h, x, y]) => {
    const m = new Mesh(new BoxGeometry(w, h, THICK + 0.03), frameLook);
    m.position.set(x, y, 0);
    return m;
  });
  const casement = new Group();
  casement.add(whole, broken, ...frame);
  const stamp = new Mesh(shape("stamp"), new ShaderMaterial({ vertexShader: STAMP_VERTEX, fragmentShader: STAMP_FRAGMENT }));
  front.add(casement, stamp);

  const AMBER = new Color("#f59e0b"), RED = new Color("#ef4444"), TEAL = new Color("#2dd4bf"), COLD = new Color(0.02, 0.024, 0.034), WARM = new Color(2.2, 1.75, 1.2);
  const shift = new Vector2(), ray = new Raycaster(), hit = new Vector3();
  let near = 3, at: Vector2 | null = null, spot: { x: number; y: number } | null = null;

  return {
    scene, camera,
    resize(room: Room) {
      const wide = room.width / room.height, across = (room.right - room.left) / 2, tall = (room.top - room.bottom) / 2;
      const lens = Math.max(WIDE / (2 * across * wide * FAR * 0.8), HIGH / (2 * tall * FAR * 0.78));
      camera.fov = (Math.atan(lens) * 360) / Math.PI;
      camera.aspect = wide;
      near = 0.62 * Math.min(WIDE / 2 / (lens * wide), HIGH / 2 / lens);
      shift.set((room.left + room.right) / 2, (room.top + room.bottom) / 2);
      sky.material.uniforms.uAspect!.value = wide;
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
      const u = glass.uniforms, free = 1 - shot.near;
      on.value = shot.lamp;
      proven.value = shot.proven;
      u.uInkOn!.value = shot.ink;
      u.uScan!.value = shot.scan;
      u.uMarks!.value = shot.scan > 0 ? 1 : 0;
      u.uWipe!.value = shot.wipe * 0.92;
      u.uCrack!.value = shot.crack * (shot.proven > 0 ? 1 - ramp(shot.proven, 0, 0.5) : 1);
      u.uBurst!.value = shot.burst;
      const solid = u.uCrack!.value === 0 && shot.burst === 0;
      whole.visible = solid;
      broken.visible = !solid;
      tone.value.copy(AMBER).lerp(RED, shot.crack).lerp(TEAL, shot.proven);
      led.material.uniforms.uColor!.value.copy(COLD).lerp(WARM, shot.lamp);
      beam.visible = glow.visible = shot.lamp > 0;

      // The stamp swings in, hits, rests for a moment and leaves. The pane gives way a little under the blow.
      const come = smooth(ramp(shot.stamp, 0, 0.3)), fall = ramp(shot.stamp, 0.32, HITS) ** 2, leave = smooth(ramp(shot.stamp, 0.6, 1)), off = Math.max(1 - come, leave);
      stamp.visible = shot.stamp > 0 && shot.stamp < 1;
      stamp.position.set(Number(STAMP[0]) + off * 3.4, Number(STAMP[1]) + off * 2.2, THICK / 2 + 1.5 * (1 - fall) + leave * 1.6 + off * 1.2);
      stamp.rotation.set(-0.25 * off - 0.62 * (1 - fall) - 0.3 * leave, 0.5 * off, LEAN - 0.55 * off);
      u.uPress!.value = stamp.visible ? fall * (1 - leave) * 0.9 + (1 - off) * (1 - fall) * 0.25 : 0;
      const blow = ramp(shot.stamp, HITS - 0.02, HITS + 0.03) * (1 - smooth(ramp(shot.stamp, HITS + 0.03, 0.8)));
      casement.rotation.x = -0.035 * blow;
      casement.position.z = -0.12 * blow;

      street.rotation.y = 0.5 - shot.orbit * 0.42 + drift.x * 0.05;
      const away = FAR * (near / FAR) ** shot.near * (1 - 0.1 * smooth(shot.wipe) * free * (1 - shot.proven));
      camera.position.set(drift.x * 0.75 * free, (0.35 + drift.y * 0.4) * free, away);
      camera.lookAt(0, 0, -1.2 * free);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8]! -= shift.x * free;
      camera.projectionMatrix.elements[9]! -= shift.y * free;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      sky.material.uniforms.uHeart!.value.set(shift.x * free, shift.y * free);
      sky.material.uniforms.uDrift!.value.set(drift.x * 0.01 + shot.orbit * 0.05, drift.y * 0.008);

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
      for (const t of [files.night, files.lamp, touch.map, ink, wipe]) renderer.initTexture(t);
      const hidden: Mesh[] = [];
      front.traverse((o) => { if (o instanceof Mesh && !o.visible) { o.visible = true; hidden.push(o); } });
      await Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(front, camera)]);
      for (const m of hidden) m.visible = false;
    },
    dispose() {
      for (const s of [scene, front]) s.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } });
      for (const t of [files.night, files.lamp, behind, touch.map, ink, wipe]) t.dispose();
    },
  };
}
