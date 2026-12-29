"use client";
import { useEffect } from "react";

/** One lamp for the whole page: glass near the pointer lights up. It only tells the pane where the pointer is, the rest is CSS. */
export function Lamp() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let pane: HTMLElement | null = null, x = 0, y = 0, frame = 0;
    const paint = () => {
      frame = 0;
      if (!pane) return;
      const r = pane.getBoundingClientRect();
      pane.style.setProperty("--x", `${(x - r.left).toFixed(0)}px`);
      pane.style.setProperty("--y", `${(y - r.top).toFixed(0)}px`);
    };
    const move = (e: PointerEvent) => {
      pane = e.target instanceof Element ? e.target.closest<HTMLElement>(".window > *, .panel, .persona") : null;
      x = e.clientX;
      y = e.clientY;
      if (pane) frame ||= requestAnimationFrame(paint);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("pointermove", move); };
  }, []);
  return null;
}
