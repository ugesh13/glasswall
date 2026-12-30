"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon } from "./icon";

const LINKS = [
  { href: "/scoreboard", label: "Scoreboard" },
  { href: "/patterns", label: "Patterns" },
  { href: "/metrics", label: "Metrics" },
  { href: "/how-it-works", label: "How it works" },
];
type NavItem = { href: string; label: string };

function Items({ extra, tall }: { extra: NavItem | null; tall?: boolean }) {
  const path = usePathname();
  return [...LINKS, ...(extra ? [extra] : [])].map(({ href, label }) => {
    const here = path === href || path.startsWith(`${href}/`);
    return (
      <li key={href}>
        <Link href={href} prefetch={false} aria-current={here ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded px-3 ${tall ? "w-full" : ""} ${here ? "font-semibold text-navy underline decoration-teal decoration-2 underline-offset-8" : "text-muted hover:text-navy"}`}>
          {label}
        </Link>
      </li>
    );
  });
}

export function DesktopNav({ extra }: { extra: NavItem | null }) {
  return <nav aria-label="Main" className="hidden md:block"><ul className="flex"><Items extra={extra} /></ul></nav>;
}

export function MobileNav({ extra }: { extra: NavItem | null }) {
  const path = usePathname();
  const box = useRef<HTMLDetailsElement>(null);
  const shown = useRef(path);
  // Closes after a page change, but not on the first run: the menu may be open before this code has loaded.
  useEffect(() => { if (shown.current !== path && box.current) box.current.open = false; shown.current = path; }, [path]);
  return (
    <details ref={box} className="group md:hidden" onKeyDown={(e) => { if (e.key === "Escape" && box.current?.open) { box.current.open = false; box.current.querySelector("summary")?.focus(); } }}>
      <summary className="flex size-11 list-none items-center justify-center rounded [&::-webkit-details-marker]:hidden" aria-label="Menu"><Icon name="menu" size={20} /></summary>
      <nav aria-label="Main" className="glass absolute inset-x-0 top-full border-x-0 px-3 py-2" style={{ background: "#fff" }}><ul className="grid"><Items extra={extra} tall /></ul></nav>
    </details>
  );
}
