import type { Camera, Scene, Vector2, WebGLRenderer } from "three";
import type { Shot } from "./script";

/** The part of the screen that the text leaves free, in the lens' units: -1 is left and bottom, 1 is right and top. */
export interface Room { width: number; height: number; ratio: number; wide: boolean; left: number; right: number; bottom: number; top: number }
/** `k` is how far things may move toward their goal in this frame, 0 to 1. `drift` is the pointer, smoothed. */
export interface Step { shot: Shot; drift: Vector2; now: number; dt: number; k: number }

/** One scene of the film. The stage asks one act at a time to move and to draw. */
export interface Act {
  scene: Scene;
  camera: Camera;
  resize(room: Room): void;
  /** Returns true while something still moves by itself. */
  step(s: Step): boolean;
  /** Sends pictures and shaders to the graphics card ahead of time, so the first frame does not stall. */
  warm(renderer: WebGLRenderer): Promise<void>;
  render(renderer: WebGLRenderer): void;
  dispose(): void;
}
