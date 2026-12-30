import type { IconName } from "@/lib/labels";

/** One hand-drawn set: 16 px grid, 1.5 px stroke, round ends. */
const PATHS: Record<IconName, string> = {
  file: "M4 1.75h5L12.25 5v9.25H4zM9 1.75V5h3.25M6 8h4M6 10.75h4",
  person: "M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3 14c.4-2.7 2.4-4.25 5-4.25S12.6 11.3 13 14",
  work: "M2.5 13.5 8 8M9.25 2.25a3.25 3.25 0 0 0 4.5 4.5L11.5 9 7 4.5zM2.5 13.5l1-3 2 2z",
  pause: "M5.5 3.5v9M10.5 3.5v9",
  send: "M14 2 7 9M14 2 9.5 14 7 9 2 6.5z",
  return: "M6 3 2.5 6.5 6 10M2.5 6.5H10a3.5 3.5 0 0 1 0 7H7",
  eye: "M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8ZM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  check: "m3 8.5 3.25 3.25L13 4.75",
  cross: "m4 4 8 8M12 4l-8 8",
  clock: "M8 14.25A6.25 6.25 0 1 0 8 1.75a6.25 6.25 0 0 0 0 12.5ZM8 4.75V8l2.25 1.5",
  swap: "M2.5 5.5h10M10 3l2.5 2.5L10 8M13.5 10.5h-10M6 8l-2.5 2.5L6 13",
  ask: "M2 2.75h12v8.5H8L5 14v-2.75H2zM6.5 5.75a1.5 1.5 0 1 1 1.5 1.75v.5M8 9.5v.01",
  answer: "M2 2.75h12v8.5H8L5 14v-2.75H2zM5 6h6M5 8.25h4",
  scan: "M2 5V2.5h2.5M11.5 2.5H14V5M14 11v2.5h-2.5M4.5 13.5H2V11M4.5 8h7",
  pen: "m10.5 2.5 3 3L5.5 13.5l-3.5.5.5-3.5z",
  up: "M8 13.5v-11M3.5 7 8 2.5 12.5 7",
  flag: "M3.5 14.25V2M3.5 2.5h8.75L10.5 5.5l1.75 3H3.5",
  alert: "M8 2 1.5 13.5h13zM8 6.5v3M8 11.5v.01",
  copy: "M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3",
  bolt: "M9 1.5 3 9h4.5L7 14.5 13 7H8.5z",
  device: "M4.5 1.75h7v12.5h-7zM7.25 12h1.5",
  crowd: "M5.5 7.25a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM1.75 13c.25-2.25 1.75-3.5 3.75-3.5S9 10.75 9.25 13M10.5 7.25a2 2 0 0 0 0-4M11.25 9.6c1.7.25 2.8 1.45 3 3.4",
  silence: "M2 2.75h12v8.5H8L5 14v-2.75H2zM5.5 7h.01M8 7h.01M10.5 7h.01",
  gavel: "m6 3 5 5M8.5 1.5 12.5 5.5M4 5l4.5 4.5M7 7.5l-5 5 1.5 1.5 5-5M9.5 14h4.5",
  search: "M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM10.25 10.25 14 14",
  menu: "M2 4.5h12M2 8h12M2 11.5h12",
  out: "M6.5 2.5H2.5v11h4M10 5l3 3-3 3M13 8H6",
  in: "M9.5 2.5h4v11h-4M6.5 5l3 3-3 3M9.5 8H2.5",
  chevron: "m4 6 4 4 4-4",
  external: "M6.5 3H3v10h10V9.5M9.5 2.5h4v4M13.5 2.5 7.5 8.5",
  refresh: "M13.5 3v3.5H10M13.25 6.5A5.75 5.75 0 1 0 13.75 9",
  phone: "M5.75 2.25H3.5A1.25 1.25 0 0 0 2.25 3.5c0 5.66 4.59 10.25 10.25 10.25a1.25 1.25 0 0 0 1.25-1.25v-2.25L10.5 9l-1.4 1.65A8.4 8.4 0 0 1 5.35 6.9L7 5.5z",
  mic: "M8 9.75A2.25 2.25 0 0 0 10.25 7.5V4a2.25 2.25 0 0 0-4.5 0v3.5A2.25 2.25 0 0 0 8 9.75ZM3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.25",
  sound: "M2.25 6.25h2.5L8 3.25v9.5l-3.25-3h-2.5zM10.5 6a2.75 2.75 0 0 1 0 4M12.25 4a5.5 5.5 0 0 1 0 8",
};

export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={PATHS[name]} />
    </svg>
  );
}
