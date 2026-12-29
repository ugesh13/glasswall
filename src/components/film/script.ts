/** The film on the home page: one streetlight case, told by scrolling. This file only turns a scroll
 *  position into numbers, so the whole story can be read, changed and tested in one place. */
export const BEATS = [
  { id: "wall", screens: 1 },
  { id: "closed", screens: 0.85 },
  { id: "audit", screens: 0.85 },
  { id: "look", screens: 0.9 },
  { id: "rejected", screens: 0.9 },
  { id: "proven", screens: 0.95 },
  { id: "gap", screens: 0.9 },
] as const;
export type BeatId = (typeof BEATS)[number]["id"];

/** Height of the film without the screen it is shown on. */
export const SCREENS = BEATS.reduce((sum, b) => sum + b.screens, 0);

/** 0 to 1 over the whole film becomes a position in beats: 2.5 is the middle of the third beat. */
export function toBeat(progress: number): number {
  let left = Math.min(1, Math.max(0, progress)) * SCREENS;
  for (let i = 0; i < BEATS.length; i++) {
    const { screens } = BEATS[i]!;
    if (left <= screens) return i + left / screens;
    left -= screens;
  }
  return BEATS.length;
}
/** Where a beat can be read best. */
export function toProgress(beat: number): number {
  const whole = Math.min(BEATS.length - 1, Math.floor(beat));
  const before = BEATS.slice(0, whole).reduce((sum, b) => sum + b.screens, 0);
  return (before + (beat - whole) * BEATS[whole]!.screens) / SCREENS;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const ramp = (x: number, from: number, to: number): number => clamp((x - from) / (to - from));
export const smooth = (x: number): number => x * x * (3 - 2 * x);
const glide = (x: number): number => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** How visible the words of a beat are. The first is there from the start, the last stays. */
export function wordsAt(beat: number, index: number): number {
  const come = index === 0 ? 1 : smooth(ramp(beat, index + 0.1, index + 0.32));
  const go = index === BEATS.length - 1 ? 1 : 1 - smooth(ramp(beat, index + (index === 0 ? 0.22 : 0.86), index + (index === 0 ? 0.5 : 1.02)));
  return Math.min(come, go);
}

export interface Shot {
  act: "wall" | "street";
  /** Wall: 0 = the whole wall, 1 = nose against one pane. */
  dive: number;
  /** Wall: which pane the camera is at, the frosted one on the way in or a proven one on the way out. */
  door: "unproven" | "proven";
  /** Wall: 1 = only the unproven panes stay bright. */
  focus: number;
  /** Milky glass over everything while the camera passes through a pane. */
  veil: number;
  /** Street: 1 = the pane fills the screen, 0 = the full picture. */
  near: number;
  stamp: number;
  ink: number;
  scan: number;
  wipe: number;
  crack: number;
  burst: number;
  lamp: number;
  /** 0 = frosted amber, 1 = clear and proven. */
  proven: number;
  /** A slow turn of the street through the whole act. */
  orbit: number;
}

/** A tube that starts badly: two short flashes, then it holds. */
export function flicker(x: number): number {
  if (x <= 0) return 0;
  if (x < 0.12) return 0.55;
  if (x < 0.24) return 0.04;
  if (x < 0.34) return 0.85;
  if (x < 0.46) return 0.12;
  return 0.8 + 0.2 * ramp(x, 0.46, 1);
}

export function shotAt(beat: number): Shot {
  const street = beat >= 0.98 && beat < 6.04;
  const back = beat >= 3;
  const heal = smooth(ramp(beat, 5.18, 5.62));
  return {
    act: street ? "street" : "wall",
    dive: back ? 1 - glide(ramp(beat, 6.04, 6.62)) : glide(ramp(beat, 0.2, 0.98)),
    door: back ? "proven" : "unproven",
    focus: smooth(ramp(beat, 6.45, 6.75)),
    veil: Math.max(smooth(ramp(beat, 0.8, 0.97)) * (1 - smooth(ramp(beat, 1, 1.16))), smooth(ramp(beat, 5.92, 6.03)) * (1 - smooth(ramp(beat, 6.06, 6.22)))),
    near: Math.max(1 - smooth(ramp(beat, 0.98, 1.42)), glide(ramp(beat, 5.78, 6.04))),
    stamp: ramp(beat, 1.36, 1.82),
    ink: beat >= 1.56 ? 1 : 0,
    scan: ramp(beat, 2.16, 2.78),
    wipe: smooth(ramp(beat, 3.12, 3.7)),
    crack: ramp(beat, 4.08, 4.2),
    burst: smooth(ramp(beat, 4.18, 4.66)) * (1 - heal),
    lamp: flicker(ramp(beat, 5.02, 5.3)),
    proven: smooth(ramp(beat, 5.3, 5.66)),
    orbit: ramp(beat, 1, 6),
  };
}
