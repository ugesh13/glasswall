"use client";
import { type ReactNode, useEffect, useRef } from "react";

/** Turns its content a little toward the pointer, like a card held in the hand. `rest` is the angle without a pointer.
 *  Only for a real pointer and only when motion is welcome; everywhere else the content simply stands still. */
export function Tilt({ children, className, max = 7, rest = [0, 0] }: { children: ReactNode; className?: string; max?: number; rest?: readonly [x: number, y: number] }) {
  const outer = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [rx, ry] = rest;
  useEffect(() => {
    const box = outer.current, card = inner.current;
    if (!box || !card || !matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let goalX = 0, goalY = 0, x = 0, y = 0, last = 0, frame = 0;
    const step = (now: number) => {
      const k = 1 - Math.exp(-Math.min(0.05, (now - last) / 1000) * 10);
      last = now;
      x += (goalX - x) * k;
      y += (goalY - y) * k;
      const still = Math.abs(goalX - x) + Math.abs(goalY - y) < 0.01;
      // A card that rests flat gives its layer back, so its text is drawn sharp again.
      card.style.transform = still && goalX === 0 && goalY === 0 && !rx && !ry ? "" : `rotateX(${(rx + x).toFixed(2)}deg) rotateY(${(ry + y).toFixed(2)}deg)`;
      frame = still ? 0 : requestAnimationFrame(step);
    };
    const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
    const move = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      goalX = (0.5 - (e.clientY - r.top) / r.height) * 2 * max;
      goalY = ((e.clientX - r.left) / r.width - 0.5) * 2 * max;
      wake();
    };
    const leave = () => { goalX = goalY = 0; wake(); };
    box.addEventListener("pointermove", move, { passive: true });
    box.addEventListener("pointerleave", leave);
    return () => { cancelAnimationFrame(frame); box.removeEventListener("pointermove", move); box.removeEventListener("pointerleave", leave); };
  }, [max, rx, ry]);
  return <div ref={outer} className={`tilt ${className ?? ""}`}><div ref={inner} className="tilt-card" style={rx || ry ? { transform: `rotateX(${rx}deg) rotateY(${ry}deg)` } : undefined}>{children}</div></div>;
}
