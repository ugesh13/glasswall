"use client";
import { type ReactNode, useEffect, useRef } from "react";

/** Lets the things inside turn a little with the pointer: they read `--rx` and `--ry`, which are degrees around zero.
 *  Only for a real pointer and only when motion is welcome; everywhere else they simply stand still. */
export function Turn({ children, className, max }: { children: ReactNode; className?: string; max: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box || !matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let goalX = 0, goalY = 0, x = 0, y = 0, last = 0, frame = 0;
    const step = (now: number) => {
      const k = 1 - Math.exp(-Math.min(0.05, (now - last) / 1000) * 9);
      last = now;
      x += (goalX - x) * k;
      y += (goalY - y) * k;
      const still = Math.abs(goalX - x) + Math.abs(goalY - y) < 0.01;
      if (still) { x = goalX; y = goalY; }
      box.style.setProperty("--rx", `${x.toFixed(2)}deg`);
      box.style.setProperty("--ry", `${y.toFixed(2)}deg`);
      frame = still ? 0 : requestAnimationFrame(step);
    };
    const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
    const move = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      goalX = (0.5 - (e.clientY - r.top) / r.height) * max;
      goalY = ((e.clientX - r.left) / r.width - 0.5) * 2 * max;
      wake();
    };
    const leave = () => { goalX = goalY = 0; wake(); };
    box.addEventListener("pointermove", move, { passive: true });
    box.addEventListener("pointerleave", leave);
    return () => { cancelAnimationFrame(frame); box.removeEventListener("pointermove", move); box.removeEventListener("pointerleave", leave); };
  }, [max]);
  return <div ref={ref} className={className}>{children}</div>;
}
