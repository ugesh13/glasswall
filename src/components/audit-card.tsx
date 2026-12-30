import type { ClosureEntry } from "@/lib/services/reads";
import { AI_NOTE, EVIDENCE, isPositive, modelOf, reasonLabel, REJECT } from "@/lib/labels";
import { formatDateTime } from "@/lib/format";
import { VerdictChip } from "./chips";
import { Icon } from "./icon";

const SCORE_TONE: Record<string, string> = { genuine: "var(--color-proven)", suspect: "var(--color-unproven)", invalid: "var(--color-breach)" };

export function AuditCard({ audit }: { audit: NonNullable<ClosureEntry["audit"]> }) {
  const saved = audit.fromCache ? `Served from cache: this exact text was audited before by ${modelOf(audit.model).name}.` : audit.model ? `Judged by ${modelOf(audit.model).name}.` : audit.verdict === "unavailable" ? null : "Decided by a fixed rule, no AI needed.";
  return (
    <section aria-label="Audit result" className="grid gap-3 rounded-md border border-line bg-alt p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h4 className="font-medium">Audit</h4>
        <VerdictChip verdict={audit.verdict} />
      </div>
      {audit.score !== null && (
        <div className="grid grid-cols-[1fr_auto] items-center gap-3">
          <div className="h-2 overflow-hidden rounded-full bg-line"><div className="grow h-full rounded-full" style={{ width: `${audit.score}%`, background: SCORE_TONE[audit.verdict] }} /></div>
          <p className="num text-sm" aria-label={`Score ${audit.score} out of 100`}>{audit.score}/100</p>
        </div>
      )}
      <p>{audit.rationale}</p>
      {audit.reasonCodes.length > 0 && (
        <ul className="grid gap-1 text-sm">
          {audit.reasonCodes.map((c) => <li key={c} className="flex items-center gap-2"><Icon name={isPositive(c) ? "check" : "cross"} size={14} className={isPositive(c) ? "text-proven" : "text-breach"} />{reasonLabel(c)}</li>)}
        </ul>
      )}
      <p className="text-sm text-muted">{AI_NOTE} It cannot see the work itself.{saved ? ` ${saved}` : ""}</p>
    </section>
  );
}

/** One attempt to close a case: what the officer wrote, what the audit said, what the citizen said. */
export function ClosureView({ closure }: { closure: ClosureEntry }) {
  return (
    <article className="grid gap-3">
      <h3 className="text-base font-medium">Closure {closure.attempt}{closure.officer ? <> by <span className="num">{closure.officer}</span></> : null}, {formatDateTime(closure.at)}</h3>
      <blockquote className="rounded-md border border-line bg-bg p-4">
        <p className="whitespace-pre-line">{closure.remark}</p>
        <p className="mt-2 text-sm text-muted">{EVIDENCE[closure.evidenceType as keyof typeof EVIDENCE] ?? closure.evidenceType}{closure.evidenceNote ? `: ${closure.evidenceNote}` : ""}</p>
      </blockquote>
      {closure.audit && <AuditCard audit={closure.audit} />}
      {closure.overridden && <p className="chip tone-unproven w-fit"><Icon name="gavel" size={14} />Officer overrode the audit</p>}
      {closure.decision === "confirm" && <p className="flex items-center gap-2"><Icon name="check" className="text-proven" />The citizen confirmed it is fixed.</p>}
      {closure.decision === "reject" && (
        <p className="flex items-start gap-2"><Icon name="cross" className="mt-1 shrink-0 text-breach" /><span>The citizen said it is not fixed: {REJECT[closure.reasonCode as keyof typeof REJECT]?.toLowerCase() ?? "no reason given"}.{closure.comment ? <span className="block text-sm text-muted">{closure.comment}</span> : null}</span></p>
      )}
    </article>
  );
}
