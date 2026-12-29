import { formatSpan } from "@/lib/format";
import { LEVEL, STATUS, VERDICT } from "@/lib/labels";
import type { SlaState } from "@/lib/sla";
import type { Status } from "@/lib/state-machine";
import { Icon } from "./icon";

export function StatusChip({ status }: { status: Status }) {
  const s = STATUS[status];
  return <span className={`chip tone-${s.tone}`}><Icon name={s.icon} size={14} />{s.label}</span>;
}

/** Says the same in words as in colour. A stopped clock reports how the case ended, not a countdown. */
export function slaText(sla: SlaState): string {
  const used = `${Math.floor(sla.percent)}% of time used`;
  if (sla.stopped) return sla.breached ? `Took ${formatSpan(-sla.remainingMs)} too long` : `On time, ${used}`;
  if (sla.paused) return `Paused at ${Math.floor(sla.percent)}%`;
  if (sla.breached) return `Late by ${formatSpan(-sla.remainingMs)}`;
  return `${Math.floor(sla.percent)}% used, ${formatSpan(sla.remainingMs)} left`;
}

const SLA_TONE = { ok: "proven", warn: "unproven", breach: "breach", paused: "quiet" } as const;
export function SlaChip({ sla }: { sla: SlaState }) {
  return (
    <span className={`chip tone-${SLA_TONE[sla.tone]}`}>
      <Icon name={sla.paused ? "pause" : sla.breached ? "alert" : "clock"} size={14} />
      <span className="tabular-nums">{slaText(sla)}</span>
    </span>
  );
}

/** Codes such as OFF-014 are set in the number font, words such as "Nobody" are not. */
export const Who = ({ name }: { name: string | null }) => <span className={`whitespace-nowrap ${name && /^[A-Z]+-\d+$/.test(name) ? "num" : ""}`}>{name ?? "Nobody"}</span>;

export function EscalationBadge({ level }: { level: number }) {
  const l = LEVEL[level];
  if (!l) return null;
  return <span className="chip tone-breach" title={`${l.name}. ${l.rule}.`}><Icon name="up" size={14} />{l.short}</span>;
}

export function VerdictChip({ verdict }: { verdict: string }) {
  const v = VERDICT[verdict] ?? VERDICT.unavailable!;
  return <span className={`chip tone-${v.tone}`}><Icon name={v.icon} size={14} />{v.label}</span>;
}
