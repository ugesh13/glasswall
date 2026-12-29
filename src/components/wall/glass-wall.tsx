"use client";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { STATUS_OF_WALL } from "./legend";
import type { WallScene } from "./scene";
import type { Pane } from "./static-wall";
import { refSlug } from "@/lib/format";

/** Shows the still wall first. The 3D one replaces it only on a wide screen with WebGL, enough data
 *  allowance, and no wish for less motion. If anything fails, the still wall simply stays. */
export function GlassWall({ panes, still }: { panes: readonly Pane[]; still: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<WallScene | null>(null);
  const latest = useRef(panes);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState<{ pane: Pane; x: number; y: number } | null>(null);

  useEffect(() => { latest.current = panes; scene.current?.update(panes); }, [panes]);

  useEffect(() => {
    const quiet = matchMedia("(prefers-reduced-motion: reduce)");
    const wide = matchMedia("(min-width: 900px)");
    let gone = false;
    const stop = () => { scene.current?.dispose(); scene.current = null; setReady(false); setTip(null); };
    const start = async () => {
      const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
      if (gone || scene.current || quiet.matches || !wide.matches || saving || !canvas.current) return;
      try {
        const { createWall } = await import("./scene");
        if (gone || scene.current || !canvas.current) return;
        scene.current = createWall(canvas.current, {
          panes: latest.current,
          onReady: () => setReady(true),
          onHover: (pane, x, y) => setTip(pane && { pane, x, y }),
          onPick: (pane) => router.push(`/case/${refSlug(pane.refNo)}`),
          onLost: stop,
        });
      } catch { stop(); }
    };
    const change = () => { if (quiet.matches || !wide.matches) stop(); else void start(); };
    const idle = window.setTimeout(() => void start(), 60);
    quiet.addEventListener("change", change);
    wide.addEventListener("change", change);
    return () => { gone = true; window.clearTimeout(idle); quiet.removeEventListener("change", change); wide.removeEventListener("change", change); stop(); };
  }, [router]);

  return (
    <div className="contents" aria-hidden="true">
      <div className={`pointer-events-none transition-opacity duration-700 min-[900px]:absolute min-[900px]:top-1/2 min-[900px]:right-6 min-[900px]:w-1/2 min-[900px]:-translate-y-1/2 ${ready ? "opacity-0" : ""}`}>{still}</div>
      <canvas ref={canvas} className={`absolute inset-0 hidden size-full transition-opacity duration-700 min-[900px]:block ${ready ? "" : "pointer-events-none opacity-0"}`} />
      {tip && (
        <div className="glass pointer-events-none absolute z-10 rounded-md px-3 py-2 text-sm whitespace-nowrap" style={{ left: Math.max(8, tip.x - 90), top: tip.y + 22 }}>
          <span className="num block font-medium">{tip.pane.refNo}</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[2px]" style={{ background: STATUS_OF_WALL[tip.pane.state].fill }} />{STATUS_OF_WALL[tip.pane.state].label}</span>
        </div>
      )}
    </div>
  );
}
