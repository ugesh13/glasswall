"use client";
import { useState } from "react";
import { Icon } from "../icon";
import { FormError, LiveText } from "./fields";
import { useApi } from "./use-api";

/** The mail link never holds the address of an office, so a slip in the demo cannot reach a real official. */
export function DraftActions({ id, subject, body, refNo, open, testAddress }: { id: string; subject: string; body: string; refNo: string; open: boolean; testAddress: string | null }) {
  const { send, failure, busy } = useApi();
  const [text, setText] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${subject}\n\n${body}`); setText("Copied."); } catch { setText("The browser did not allow copying. Open the e-mail and select the text."); }
  };
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {open && <button type="button" className="btn btn-small" disabled={busy} aria-label={`Approve and send the e-mail about ${refNo}`} onClick={async () => { setText(""); const r = await send<{ status: string }>(`/api/drafts/${id}/send`); if (r) setText(r.status === "sent" ? "Approved and sent to the test address." : "Approved, but not sent. The reason is shown above."); }}>{busy ? "Sending…" : "Approve and send"}</button>}
        <button type="button" className="btn btn-small" aria-label={`Copy the e-mail about ${refNo}`} onClick={() => void copy()}><Icon name="copy" />Copy</button>
        <a className="btn btn-small" aria-label={`Open the e-mail about ${refNo} in your mail program`} href={`mailto:${testAddress ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>Open in mail program</a>
      </div>
      <FormError failure={failure} />
      <LiveText>{text}</LiveText>
    </div>
  );
}
