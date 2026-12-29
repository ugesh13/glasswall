import type { ReactNode } from "react";

/** A table that may be wider than a phone. It has a name and takes the keyboard focus, so it can also
 *  be scrolled with the arrow keys. */
export function TableScroll({ name, className = "", children }: { name: string; className?: string; children: ReactNode }) {
  return <div className={`table-scroll ${className}`} tabIndex={0} role="region" aria-label={`${name}, scrolls sideways on small screens`}>{children}</div>;
}
