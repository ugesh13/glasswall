import type { ReactNode } from "react";
import type { Ms } from "@/lib/clock";
import { formatAgo, formatDateTime } from "@/lib/format";
import { eventLabel, ROLE } from "@/lib/labels";
import { Icon } from "./icon";

export interface TimelineRow { key: string; type: string; role: string; actor: string | null; at: Ms; detail?: ReactNode }

export function Timeline({ rows, now }: { rows: readonly TimelineRow[]; now: Ms }) {
  return (
    <ol className="grid">
      {rows.map((e, i) => {
        const { text, icon, tone } = eventLabel(e.type);
        return (
          <li key={e.key} className="relative grid grid-cols-[2rem_1fr] gap-3 pb-6 last:pb-0">
            {i < rows.length - 1 && <span aria-hidden="true" className="absolute top-8 bottom-0 left-4 w-px bg-line" />}
            <span className={`tone-${tone} grid size-8 place-items-center rounded-full border bg-bg`} style={{ borderColor: "color-mix(in srgb, var(--tone) 55%, transparent)", color: "var(--tone)" }}><Icon name={icon} /></span>
            <div className="grid gap-1 pt-1">
              <p className="font-medium">{text}</p>
              <p className="text-sm text-muted">
                {e.actor ? <><span className="num">{e.actor}</span>, </> : null}{ROLE[e.role] ?? e.role}, <time dateTime={new Date(e.at).toISOString()}>{formatDateTime(e.at)}</time> ({formatAgo(e.at, now)})
              </p>
              {e.detail}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
