"use client";
import { type ReactNode, useState } from "react";
import { EVIDENCE } from "@/lib/labels";
import type { SampleRemark } from "@/lib/samples";
import { EVIDENCE_TYPES } from "@/lib/validation/schemas";
import { Icon } from "../icon";
import { Field, FormError, LiveText } from "./fields";
import { useApi, useFocusInvalid } from "./use-api";

export interface Colleague { id: string; pseudonym: string; role: string }
type Evidence = SampleRemark["evidenceType"];

export function TakeCase({ caseId }: { caseId: string }) {
  const { send, failure, busy } = useApi();
  return (
    <div className="grid gap-3">
      <button type="button" className="btn btn-main w-fit" disabled={busy} onClick={() => void send(`/api/complaints/${caseId}/assign`)}>{busy ? "Taking the case…" : "Take this case"}</button>
      <FormError failure={failure} />
    </div>
  );
}

export function Acknowledge({ caseId }: { caseId: string }) {
  const { send, failure, busy } = useApi();
  return (
    <div className="grid gap-3">
      <button type="button" className="btn w-fit" disabled={busy} onClick={() => void send(`/api/complaints/${caseId}/acknowledge`)}><Icon name="check" />{busy ? "Saving…" : "I have seen this escalation"}</button>
      <FormError failure={failure} />
    </div>
  );
}

export function ClosureForm({ caseId, first, examples }: { caseId: string; first: { remark: string; evidenceType: Evidence; evidenceNote: string }; examples: { label: string; sample: SampleRemark }[] }) {
  const { send, failure, busy } = useApi();
  const [v, setV] = useState(first);
  const form = useFocusInvalid(failure);
  const errors = failure?.fields ?? {};
  return (
    <form ref={form} noValidate className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void send(`/api/complaints/${caseId}/closure`, { remark: v.remark, evidenceType: v.evidenceType, ...(v.evidenceNote.trim() ? { evidenceNote: v.evidenceNote } : {}) }); }}>
      <div className="flex flex-wrap gap-2">{examples.map((x) => <button key={x.label} type="button" className="btn btn-small" disabled={busy} onClick={() => setV({ remark: x.sample.remark, evidenceType: x.sample.evidenceType, evidenceNote: x.sample.evidenceNote })}>{x.label}</button>)}</div>
      <Field label="What was done?" hint="What, where, when, and how you checked it. At least 20 characters." error={errors.remark}>
        {(p) => <textarea {...p} className="input min-h-32" maxLength={2000} value={v.remark} onChange={(e) => setV({ ...v, remark: e.target.value })} />}
      </Field>
      <Field label="Evidence" error={errors.evidenceType}>
        {(p) => <select {...p} className="input" value={v.evidenceType} onChange={(e) => setV({ ...v, evidenceType: e.target.value as Evidence })}>{EVIDENCE_TYPES.map((t) => <option key={t} value={t}>{EVIDENCE[t]}</option>)}</select>}
      </Field>
      {v.evidenceType !== "none" && (
        <Field label="Where can it be found?" hint="A note or photo number. The audit reads this text, it does not open files." error={errors.evidenceNote}>
          {(p) => <input {...p} className="input" maxLength={500} autoComplete="off" value={v.evidenceNote} onChange={(e) => setV({ ...v, evidenceNote: e.target.value })} />}
        </Field>
      )}
      <FormError failure={failure} />
      <button type="submit" className="btn btn-main w-fit" disabled={busy}>{busy ? "Auditing closure…" : "Submit closure"}</button>
      <LiveText>{busy ? "The closure is saved. The audit is reading it." : ""}</LiveText>
    </form>
  );
}

/** A form that stays closed until it is needed, so the usual next step stays easy to find. */
function Fold({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group border-t border-line">
      <summary className="flex min-h-12 list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden">{label}<Icon name="chevron" className="text-muted transition-transform group-open:rotate-180" /></summary>
      <div className="pt-1 pb-5">{children}</div>
    </details>
  );
}

function OneText({ path, name, label, hint, button, rows = "min-h-24", max, extra = {} }: { path: string; name: string; label: string; hint: string; button: string; rows?: string; max: number; extra?: object }) {
  const { send, failure, busy } = useApi();
  const [text, setText] = useState("");
  const form = useFocusInvalid(failure);
  return (
    <form ref={form} noValidate className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void send(path, { ...extra, [name]: text }); }}>
      <Field label={label} hint={hint} error={failure?.fields?.[name]}>{(p) => <textarea {...p} className={`input ${rows}`} maxLength={max} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
      <FormError failure={failure} />
      <button type="submit" className="btn w-fit" disabled={busy}>{busy ? "Sending…" : button}</button>
    </form>
  );
}

export const RequestInfo = ({ caseId }: { caseId: string }) => (
  <Fold label="Ask the citizen a question"><OneText path={`/api/complaints/${caseId}/info-request`} name="question" label="Your question" hint="At least 10 characters. The clock pauses until the citizen answers." button="Send question" max={500} /></Fold>
);
export const OverrideAudit = ({ caseId }: { caseId: string }) => (
  <Fold label="Override the audit"><OneText path={`/api/complaints/${caseId}/closure/override`} name="justification" label="Why is the audit wrong?" hint="At least 30 characters. Your supervisor gets a notice, and the override counts on the scoreboard." button="Override and ask the citizen" max={1000} /></Fold>
);

/** Hand over with a reason, or (for a supervisor) give the case to anyone in the department. */
export function PassOn({ caseId, colleagues, ownerId, viewerId, mode }: { caseId: string; colleagues: Colleague[]; ownerId: string | null; viewerId: string; mode: "handoff" | "reassign" }) {
  const { send, failure, busy } = useApi();
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const form = useFocusInvalid(failure);
  const errors = failure?.fields ?? {};
  const list = colleagues.filter((c) => c.id !== ownerId);
  const handoff = mode === "handoff";
  return (
    <Fold label={handoff ? "Hand over to a colleague" : "Assign to an officer"}>
      <form ref={form} noValidate className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void send(`/api/complaints/${caseId}/${handoff ? "handoff" : "assign"}`, handoff ? { toOfficerId: to, reason } : { officerId: to }); }}>
        <Field label="Officer" {...(handoff ? { hint: "The clock keeps running. A hand-over never resets it." } : {})} error={errors.toOfficerId ?? errors.officerId}>
          {(p) => <select {...p} className="input" value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose an officer</option>{list.map((c) => <option key={c.id} value={c.id}>{c.pseudonym}{c.id === viewerId ? " (you)" : c.role === "supervisor" ? " (supervisor)" : ""}</option>)}</select>}
        </Field>
        {handoff && <Field label="Reason" hint="At least 10 characters. The citizen can read it." error={errors.reason}>{(p) => <textarea {...p} className="input min-h-20" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>}
        <FormError failure={failure} />
        <button type="submit" className="btn w-fit" disabled={busy || !to}>{busy ? "Saving…" : handoff ? "Hand over" : "Assign"}</button>
      </form>
    </Fold>
  );
}
