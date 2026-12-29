"use client";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { TableScroll } from "./table-scroll";

export interface Week { label: string; closed: number; proven: number; filed: number; rejected: number }
const H = 260, L = 32, R = 72, T = 16, B = 30;

/** Closed against proven, week by week. The space between the lines is the proof gap. */
export function WeeklyChart({ weeks }: { weeks: readonly Week[] }) {
  const [at, setAt] = useState<number | null>(null);
  // Drawn at its real width, so the labels keep their size on a phone.
  const [W, setW] = useState(1100);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setW(Math.max(240, Math.round(entry!.contentRect.width))));
    if (frame.current) watch.observe(frame.current);
    return () => watch.disconnect();
  }, []);
  const top = Math.max(4, ...weeks.map((w) => Math.max(w.closed, w.proven)));
  const step = top <= 8 ? 2 : top <= 20 ? 5 : top <= 50 ? 10 : 25;
  const max = Math.ceil(top / step) * step;
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, weeks.length - 1);
  const y = (n: number) => T + (1 - n / max) * (H - T - B);
  const line = (key: "closed" | "proven") => weeks.map((w, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(w[key]).toFixed(1)}`).join("");
  const area = `${line("closed")}${weeks.map((_, i) => weeks.length - 1 - i).map((i) => `L${x(i).toFixed(1)} ${y(weeks[i]!.proven).toFixed(1)}`).join("")}Z`;
  const last = weeks.at(-1)!;
  // Two end labels need about 18 units between them.
  const [yc, yp] = [y(last.closed), y(last.proven)];
  const push = Math.max(0, 18 - Math.abs(yc - yp)) / 2;
  const labelY = { closed: yc - (yc <= yp ? push : -push), proven: yp + (yc <= yp ? push : -push) };

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round((((e.clientX - box.left) / box.width) * W - L) / ((W - L - R) / Math.max(1, weeks.length - 1)));
    setAt(Math.min(weeks.length - 1, Math.max(0, i)));
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setAt((v) => Math.min(weeks.length - 1, Math.max(0, (v ?? (e.key === "ArrowLeft" ? weeks.length : -1)) + (e.key === "ArrowLeft" ? -1 : 1))));
  };
  const week = at === null ? null : weeks[at]!;

  return (
    <figure className="grid gap-3">
      <div className="relative" ref={frame}>
        <svg viewBox={`0 0 ${W} ${H}`} height={H} className="block w-full touch-pan-y" role="img" tabIndex={0} aria-label="Closed and proven cases per week. Use the arrow keys to read single weeks, or open the table below."
          onPointerMove={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
          {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((n) => (
            <g key={n}><line x1={L} x2={W - R} y1={y(n)} y2={y(n)} stroke="rgb(255 255 255 / 0.09)" /><text x={L - 8} y={y(n) + 4} textAnchor="end" className="num fill-muted text-[13px]">{n}</text></g>
          ))}
          <path d={area} fill="#f59e0b" fillOpacity="0.1" />
          <path d={line("closed")} fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <path d={line("proven")} fill="none" stroke="#2dd4bf" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <text x={x(0)} y={H - 8} className="fill-muted text-[13px]">{weeks[0]!.label}</text>
          <text x={x(weeks.length - 1)} y={H - 8} textAnchor="end" className="fill-muted text-[13px]">{last.label}</text>
          <text x={W - R + 12} y={labelY.closed + 4} className="fill-text text-[14px]">Closed</text>
          <text x={W - R + 12} y={labelY.proven + 4} className="fill-text text-[14px]">Proven</text>
          {[{ k: "closed" as const, c: "#f59e0b" }, { k: "proven" as const, c: "#2dd4bf" }].map(({ k, c }) => <circle key={k} cx={x(at ?? weeks.length - 1)} cy={y((week ?? last)[k])} r="4.5" fill={c} stroke="#111a2b" strokeWidth="2" />)}
          {at !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="rgb(255 255 255 / 0.35)" />}
        </svg>
        {week && at !== null && (
          <div className="pointer-events-none absolute top-0 rounded-md border border-line bg-bg px-3 py-2 text-sm whitespace-nowrap shadow-lg" style={at > weeks.length / 2 ? { right: `${100 - (x(at) / W) * 100 + 2}%` } : { left: `${(x(at) / W) * 100 + 2}%` }}>
            <p className="font-medium">Week of {week.label}</p>
            <p className="text-muted">Closed <span className="num text-text">{week.closed}</span>, proven <span className="num text-text">{week.proven}</span></p>
            <p className="text-muted">Filed <span className="num text-text">{week.filed}</span>, rejected <span className="num text-text">{week.rejected}</span></p>
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{week ? `Week of ${week.label}: closed ${week.closed}, proven ${week.proven}` : ""}</p>
      <details>
        <summary className="link w-fit">Show as a table</summary>
        <TableScroll name="Weekly numbers" className="mt-3">
          <table className="table">
            <thead><tr><th scope="col">Week of</th><th scope="col" className="right">Filed</th><th scope="col" className="right">Closed</th><th scope="col" className="right">Proven</th><th scope="col" className="right">Rejected</th></tr></thead>
            <tbody>{weeks.map((w) => <tr key={w.label}><th scope="row">{w.label}</th><td className="num right">{w.filed}</td><td className="num right">{w.closed}</td><td className="num right">{w.proven}</td><td className="num right">{w.rejected}</td></tr>)}</tbody>
          </table>
        </TableScroll>
      </details>
    </figure>
  );
}
