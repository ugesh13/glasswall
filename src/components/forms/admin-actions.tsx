"use client";
import { type ReactNode, useState } from "react";
import type { SweepResult } from "@/lib/services/sweep";
import { Icon } from "../icon";
import { Field, FormError, LiveText } from "./fields";
import { Sheet } from "./sheet";
import { useApi } from "./use-api";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Says what the sweep changed, so that a click never looks as if nothing had happened. */
function sweepText(r: SweepResult): string {
  const done = [r.escalations > 0 && `${plural(r.escalations, "escalation", "escalations")} sent`, r.expired > 0 && `${plural(r.expired, "case", "cases")} closed without an answer`].filter(Boolean);
  return done.length ? `${done.join(", ")}.` : "No deadline was missed.";
}

export function TimeMachine({ ahead }: { ahead: boolean }) {
  const { send, failure, busy } = useApi();
  const [text, setText] = useState("");
  const move = async (body: { days: number } | { reset: true }, label: string) => {
    setText("");
    const r = await send<SweepResult>("/api/admin/clock/advance", body);
    if (r) setText(`${label} ${sweepText(r)}`);
  };
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {([1, 4, 15] as const).map((days) => <button key={days} type="button" className="btn" disabled={busy} onClick={() => void move({ days }, `Moved ${plural(days, "day", "days")} forward.`)}>+{plural(days, "day", "days")}</button>)}
        <button type="button" className="btn" disabled={busy || !ahead} onClick={() => void move({ reset: true }, "Back to real time.")}><Icon name="refresh" />Real time</button>
      </div>
      <FormError failure={failure} />
      <LiveText>{busy ? "Moving the clock and checking every deadline…" : text && <><Icon name="check" className="mt-1 shrink-0 text-proven" />{text}</>}</LiveText>
    </div>
  );
}

export function SweepButton() {
  const { send, failure, busy } = useApi();
  const [text, setText] = useState("");
  return (
    <div className="grid gap-4">
      <button type="button" className="btn w-fit" disabled={busy} onClick={async () => { setText(""); const r = await send<SweepResult>("/api/admin/sweep"); if (r) setText(sweepText(r)); }}>{busy ? "Checking…" : "Run the check now"}</button>
      <FormError failure={failure} />
      <LiveText>{text && <><Icon name="check" className="mt-1 shrink-0 text-proven" />{text}</>}</LiveText>
    </div>
  );
}

export function ResetDemo() {
  const { send, failure, busy, clear } = useApi();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [text, setText] = useState("");
  const close = () => { setOpen(false); setTyped(""); clear(); };
  return (
    <div className="grid gap-4">
      <button type="button" className="btn btn-danger w-fit" onClick={() => { setText(""); setOpen(true); }}>Reset the demo</button>
      <LiveText>{text && <><Icon name="check" className="mt-1 shrink-0 text-proven" />{text}</>}</LiveText>
      <Sheet open={open} onClose={close} title="Reset the demo for everyone?">
        <p>Every complaint filed in this demo is deleted, the 1,500 example cases go back to their first state, and the clock returns to real time. Anybody else who is trying the demo right now loses their work.</p>
        <form className="grid gap-5" noValidate onSubmit={async (e) => {
          e.preventDefault();
          if (typed !== "RESET") return;
          const r = await send<{ cases: number }>("/api/admin/reset", { confirm: "RESET" });
          if (r) { setText(`Done. ${r.cases} example cases are back.`); setOpen(false); setTyped(""); }
        }}>
          <Field label="Type RESET to confirm">{(p) => <input {...p} className="input" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />}</Field>
          <FormError failure={failure} />
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn btn-danger" disabled={busy || typed !== "RESET"}>{busy ? "Resetting…" : "Reset the demo"}</button>
            <button type="button" className="btn" disabled={busy} onClick={close}>Keep everything</button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}

export function FlagDecision({ id, name }: { id: string; name: string }): ReactNode {
  const { send, failure, busy } = useApi();
  const decide = (status: "dismissed" | "confirmed") => void send(`/api/admin/integrity/${id}`, { status });
  return (
    <div className="grid gap-2">
      <div className="flex gap-2">
        <button type="button" className="btn btn-small" disabled={busy} aria-label={`Dismiss: ${name}`} onClick={() => decide("dismissed")}>Dismiss</button>
        <button type="button" className="btn btn-small" disabled={busy} aria-label={`Confirm: ${name}`} onClick={() => decide("confirmed")}>Confirm</button>
      </div>
      <FormError failure={failure} />
    </div>
  );
}
