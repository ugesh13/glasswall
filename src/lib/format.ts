import { DAY, HOUR, MINUTE, type Ms } from "./clock";

/** Indian time, written by hand instead of with Intl so the server and the browser always print the same text. */
const IST = 5.5 * HOUR;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");

export function formatDate(at: Ms): string {
  const d = new Date(at + IST);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function formatDateTime(at: Ms): string {
  const d = new Date(at + IST);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
}
/** 2026-12-29, for date inputs and `datetime` attributes. */
export const isoDay = (at: Ms): string => new Date(at + IST).toISOString().slice(0, 10);

/** "2d 4h", "3h 10m", "12m". Two units at most. */
export function formatSpan(ms: number): string {
  const t = Math.max(0, Math.round(ms / MINUTE));
  const d = Math.floor(t / 1440), h = Math.floor((t % 1440) / 60), m = t % 60;
  if (d > 0) return h > 0 ? `${d}d ${h}h` : `${d}d`;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

export function formatAgo(at: Ms, now: Ms): string {
  const gap = now - at;
  if (gap < MINUTE) return "just now";
  if (gap < HOUR) return `${Math.floor(gap / MINUTE)} min ago`;
  if (gap < DAY) return `${Math.floor(gap / HOUR)} h ago`;
  const days = Math.floor(gap / DAY);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

/** 20 h, 9.5 h, under 1 h. */
export const formatHours = (h: number): string => (h < 1 ? "under 1 h" : h < 10 ? `${Number(h.toFixed(1))} h` : `${formatCount(Math.round(h))} h`);
export const formatCount = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export const formatPct = (p: number | null): string => (p === null ? "no data" : `${p.toFixed(1)}%`);

/** GW/2026/ROA/001501 becomes GW-2026-ROA-001501, so it can be part of an address. */
export const refSlug = (refNo: string): string => refNo.replaceAll("/", "-");
