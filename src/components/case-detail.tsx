import type { ReactNode } from "react";
import { formatDate } from "@/lib/format";
import { ESCALATION_REASON, LEVEL, REJECT, VERDICT } from "@/lib/labels";
import type { CaseDetail, TimelineEvent } from "@/lib/services/reads";
import { EscalationBadge, SlaChip, StatusChip } from "./chips";
import { Icon } from "./icon";
import { Timeline } from "./timeline";

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const Quote = ({ children }: { children: ReactNode }) => <p className="mt-1 w-fit max-w-full rounded-md bg-alt px-3 py-2 whitespace-pre-line">{children}</p>;

/** The private half of an event: what people wrote. Only the citizen who filed and the department see it. */
function detailOf(e: TimelineEvent, c: CaseDetail): ReactNode {
  const p = e.payload;
  switch (e.type) {
    case "filed": return p.urgentReason ? <Quote>Marked urgent: {text(p.urgentReason)}</Quote> : null;
    case "assigned": case "handoff": return <Quote>To <span className="num">{text(p.to)}</span>{p.reason ? `. Reason: ${text(p.reason)}` : ""}</Quote>;
    case "info_requested": return <Quote>{text(p.question)}</Quote>;
    case "info_received": return <Quote>{text(p.text) || "The text was removed on request."}</Quote>;
    case "closure_submitted": { const closure = c.closures.find((x) => x.attempt === p.attempt); return closure ? <Quote>{closure.remark}</Quote> : null; }
    case "audit_completed": { const v = VERDICT[text(p.verdict)]; return v ? <p className="text-sm">Result: {v.label}{typeof p.score === "number" ? <>, <span className="num">{p.score}/100</span></> : null}</p> : null; }
    case "verified_reject": {
      const reason = REJECT[p.reasonCode as keyof typeof REJECT];
      const answered = c.closures.find((x) => x.at <= e.at); // newest first, so this is the closure the citizen judged
      const comment = p.afterConfirm ? text(p.comment) : answered?.comment;
      return reason ? <Quote>{reason}.{p.afterConfirm ? " Reopened after an earlier confirmation." : ""}{comment ? ` ${comment}` : ""}</Quote> : null;
    }
    case "escalated": {
      const level = LEVEL[Number(p.level)];
      const notice = c.escalations.find((x) => x.level === p.level && Math.abs(x.at - e.at) < 60_000)?.notice;
      return level ? <><p>To the {level.name.toLowerCase()} (<span className="num">{text(p.to)}</span>), because {ESCALATION_REASON[text(p.reason)] ?? "of the rules"}.</p>{notice && <details className="text-sm"><summary className="link inline-flex min-h-11 items-center">Read the notice that was sent</summary><Quote>{notice}</Quote></details>}</> : null;
    }
    case "me_too": return <p className="text-sm">In all, {c.meToo + 1} people reported this problem.</p>;
    case "flagged": return p.similarTo ? <p className="text-sm">Similar to <span className="num">{text(p.similarTo)}</span></p> : null;
    default: return null;
  }
}

export const CaseTimeline = ({ c }: { c: CaseDetail }) => <Timeline now={c.now} rows={c.events.map((e) => ({ key: e.id, type: e.type, role: e.role, actor: e.actor, at: e.at, detail: detailOf(e, c) }))} />;

export function CaseHead({ c, back }: { c: CaseDetail; back: ReactNode }) {
  return (
    <div className="band mb-10 grid gap-4 pt-8 pb-10">
      {back}
      <div className="grid gap-2">
        <h1 className="max-w-[30ch] text-xl md:text-2xl">{c.title}</h1>
        <p className="text-muted"><span className="num">{c.refNo}</span>, {c.category}, {c.zone}, filed on {formatDate(c.filedAt)} with the {c.department}</p>
      </div>
      <div className="flex flex-wrap gap-2"><StatusChip status={c.status} /><SlaChip sla={c.sla} /><EscalationBadge level={c.level} />{c.channel === "phone" && <span className="chip tone-quiet"><Icon name="phone" size={14} />Reported by phone</span>}</div>
    </div>
  );
}
