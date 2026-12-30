import Link from "next/link";
import { PATTERN } from "@/lib/labels";
import type { PatternKind } from "@/lib/patterns";
import type { PublicFlag } from "@/lib/services/public";
import { formatCount } from "@/lib/format";
import { Icon } from "./icon";

export const patternOf = (kind: string) => PATTERN[kind as PatternKind];
export const subjectOf = (f: PublicFlag): string => f.officer_pseudonym ?? f.zone ?? f.department ?? "Unknown";

/** The frame is only as wide as its panes, so one flag does not leave two holes. */
const WIDTH: Record<number, string> = { 1: "lg:w-1/3", 2: "sm:grid-cols-2 lg:w-2/3", 3: "sm:grid-cols-2 lg:grid-cols-3" };

/** One pane per flag: who, the number behind it, and how many cases it rests on. */
export function FlagWindow({ flags, showKind, inDepartment }: { flags: readonly PublicFlag[]; showKind?: boolean; inDepartment?: boolean }) {
  return (
    <ul className={`window ${WIDTH[Math.min(3, flags.length)]}`}>
      {flags.map((f) => {
        const p = patternOf(f.kind);
        if (!p) return null;
        return (
          <li key={`${f.kind}-${f.scope}-${subjectOf(f)}`} className="grid content-start gap-2">
            {showKind && <p className="flex items-center gap-2 text-sm text-muted"><Icon name={p.icon} className="text-unproven" />{p.name}</p>}
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className={`text-lg font-medium ${f.officer_pseudonym ? "num" : ""}`}>{subjectOf(f)}</span>
              {f.scope === "officer" && f.department && !inDepartment && <span className="text-sm text-muted">{f.department}</span>}
            </p>
            <p>{p.measure(f.stat, f.threshold)}</p>
            <p className="text-sm text-muted">Based on {formatCount(f.n)} cases{f.dept_code && !inDepartment ? <>. <Link href={`/scoreboard/${f.dept_code}`} prefetch={false} className="link">See the department</Link></> : null}</p>
          </li>
        );
      })}
      {/* Fill the last row, so the frame stays a full rectangle. */}
      {flags.length > 3 && Array.from({ length: (3 - (flags.length % 3)) % 3 }, (_, i) => <li key={`empty-${i}`} aria-hidden="true" className="!bg-alt hidden lg:block" />)}
      {flags.length > 1 && flags.length % 2 === 1 && <li aria-hidden="true" className="!bg-alt hidden sm:block lg:hidden" />}
    </ul>
  );
}
