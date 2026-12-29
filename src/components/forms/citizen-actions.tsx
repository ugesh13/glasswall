"use client";
import { type FormEvent, type ReactNode, useState } from "react";
import { REJECT } from "@/lib/labels";
import { REJECT_REASONS } from "@/lib/validation/schemas";
import { Icon } from "../icon";
import { Field, FormError } from "./fields";
import { Sheet } from "./sheet";
import { useApi, useFocusInvalid } from "./use-api";

/** The heart of the product: two buttons of the same size, nothing chosen in advance. */
export function VerifyButtons({ caseId }: { caseId: string }) {
  const [asking, setAsking] = useState<"confirm" | "reject" | null>(null);
  const { send, failure, busy, clear } = useApi();
  const close = () => { setAsking(null); clear(); };
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <button type="button" className="btn min-h-16 text-lg" disabled={busy} onClick={() => setAsking("confirm")}><Icon name="check" size={20} className="text-proven" />Yes, it is fixed</button>
        <button type="button" className="btn min-h-16 text-lg" disabled={busy} onClick={() => setAsking("reject")}><Icon name="cross" size={20} className="text-[#f87171]" />No, it is not fixed</button>
      </div>
      <Sheet open={asking === "confirm"} onClose={close} title="Is the problem really gone?">
        <p>The case becomes “proven resolved”. You can still reopen it once within 14 days.</p>
        <FormError failure={failure} />
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-main" disabled={busy} onClick={async () => { if (await send(`/api/complaints/${caseId}/verify`, { decision: "confirm" })) setAsking(null); }}>{busy ? "Saving…" : "Yes, it is fixed"}</button>
          <button type="button" className="btn" disabled={busy} onClick={close}>Go back</button>
        </div>
      </Sheet>
      <Sheet open={asking === "reject"} onClose={close} title="What is still wrong?">
        <RejectForm path={`/api/complaints/${caseId}/verify`} extra={{ decision: "reject" }} label="It is not fixed" api={{ send, failure, busy }} onDone={() => setAsking(null)} onBack={close}
          note="The case goes back to the department, one level higher, with half the time." />
      </Sheet>
    </>
  );
}

export function ReopenButton({ caseId }: { caseId: string }) {
  const [open, setOpen] = useState(false);
  const { send, failure, busy, clear } = useApi();
  const close = () => { setOpen(false); clear(); };
  return (
    <>
      <button type="button" className="btn w-fit" onClick={() => setOpen(true)}><Icon name="return" />Reopen this case</button>
      <Sheet open={open} onClose={close} title="What went wrong again?">
        <RejectForm path={`/api/complaints/${caseId}/reopen`} extra={{}} label="Reopen the case" api={{ send, failure, busy }} onDone={() => setOpen(false)} onBack={close}
          note="You can do this once. The case goes back to the department, one level higher." />
      </Sheet>
    </>
  );
}

type Api = Pick<ReturnType<typeof useApi>, "send" | "failure" | "busy">;
function RejectForm({ path, extra, label, note, api: { send, failure, busy }, onDone, onBack }: { path: string; extra: object; label: string; note: string; api: Api; onDone: () => void; onBack: () => void }) {
  const [reasonCode, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [missing, setMissing] = useState(false);
  const form = useFocusInvalid(failure);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reasonCode) { setMissing(true); form.current?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus(); return; }
    if (await send(path, { ...extra, reasonCode, ...(comment.trim() ? { comment } : {}) })) onDone();
  };
  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-5">
      <fieldset className="grid" aria-describedby={missing ? "reason-missing" : undefined}>
        <legend className="field-label mb-1">Choose one reason</legend>
        {REJECT_REASONS.map((r) => (
          <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="radio" name="reasonCode" value={r} checked={reasonCode === r} onChange={() => { setReason(r); setMissing(false); }} className="size-5 shrink-0 accent-proven" />{REJECT[r]}
          </label>
        ))}
        {missing && <p id="reason-missing" role="alert" className="field-error"><Icon name="alert" size={14} />Choose a reason first.</p>}
      </fieldset>
      <Field label="Anything to add? (optional)" hint="Only you and the department can read this. No real names or numbers, please." error={failure?.fields?.comment}>
        {(p) => <textarea {...p} className="input min-h-24" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />}
      </Field>
      <p className="text-sm text-muted">{note}</p>
      <FormError failure={failure} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn btn-main" disabled={busy}>{busy ? "Saving…" : label}</button>
        <button type="button" className="btn" disabled={busy} onClick={onBack}>Go back</button>
      </div>
    </form>
  );
}

export function AnswerForm({ caseId }: { caseId: string }) {
  const { send, failure, busy } = useApi();
  const [text, setText] = useState("");
  const form = useFocusInvalid(failure);
  return (
    <form ref={form} noValidate className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void send(`/api/complaints/${caseId}/info-response`, { text }); }}>
      <Field label="Your answer" hint="The clock starts again as soon as you answer." error={failure?.fields?.text}>
        {(p) => <textarea {...p} className="input" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />}
      </Field>
      <FormError failure={failure} />
      <button type="submit" className="btn btn-main w-fit" disabled={busy}>{busy ? "Sending…" : "Send answer"}</button>
    </form>
  );
}

/** Rights are as easy to use as the form that collected the data. */
export function DeleteMyData({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [done, setDone] = useState(false);
  const { send, failure, busy, clear } = useApi();
  const close = () => { setOpen(false); setTyped(""); clear(); };
  return (
    <>
      <div className="flex flex-wrap gap-3">{children}<button type="button" className="btn btn-danger" onClick={() => { setDone(false); setOpen(true); }}>Delete my text</button></div>
      <p role="status" className={done ? "flex items-center gap-2" : "sr-only"}>{done && <><Icon name="check" className="text-proven" />Your text and your consent record are deleted.</>}</p>
      <Sheet open={open} onClose={close} title="Delete everything you wrote?">
        <p>This removes the titles, descriptions, answers and comments you typed. It cannot be undone. Dates and statuses stay, because they are the public record of the department. The generated example cases stay too.</p>
        <form className="grid gap-5" noValidate onSubmit={async (e) => { e.preventDefault(); if (typed === "DELETE" && (await send("/api/me", { confirm: "DELETE" }, { method: "DELETE" }))) { setDone(true); setOpen(false); setTyped(""); } }}>
          <Field label="Type DELETE to confirm">{(p) => <input {...p} className="input" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />}</Field>
          <FormError failure={failure} />
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn btn-danger" disabled={busy || typed !== "DELETE"}>{busy ? "Deleting…" : "Delete my text"}</button>
            <button type="button" className="btn" disabled={busy} onClick={close}>Keep it</button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
