"use client";
import { useState } from "react";
import { emlOf, mailtoOf } from "@/lib/eml";
import { refSlug } from "@/lib/format";
import { Icon } from "../icon";
import { FormError, LiveText } from "./fields";
import { useApi } from "./use-api";

/** First a person approves. Then the text can be taken along in three ways. None of them holds the address of
 *  an office, so a slip in the demo cannot reach a real official. */
export function DraftActions({ id, subject, body, refNo, open, testAddress }: { id: string; subject: string; body: string; refNo: string; open: boolean; testAddress: string | null }) {
  const { send, failure, busy } = useApi();
  const [text, setText] = useState("");
  const mail = { to: testAddress, subject, body };
  const approve = async () => {
    setText("");
    const r = await send<{ status: string; reason: string | null }>(`/api/drafts/${id}/send`);
    if (r) setText(r.status === "sent" ? "Approved and handed to the mail service, for the test address only." : "Approved. Nothing left this website.");
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${subject}\n\n${body}`); setText("Copied."); } catch { setText("The browser did not allow copying. Open the e-mail and select the text."); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([emlOf(mail)], { type: "message/rfc822" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${refSlug(refNo)}.eml`;
    link.click();
    // Some browsers start the download a moment later.
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setText("Saved as a file. Your mail app opens it.");
  };
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {open ? <button type="button" className="btn btn-small" disabled={busy} aria-label={`Approve the e-mail about ${refNo}`} onClick={() => void approve()}><Icon name="check" />{busy ? "Approving…" : "Approve"}</button> : (
          <>
            <button type="button" className="btn btn-small" aria-label={`Copy the e-mail about ${refNo}`} onClick={() => void copy()}><Icon name="copy" />Copy</button>
            <a className="btn btn-small" aria-label={`Open in my mail app: the e-mail about ${refNo}`} href={mailtoOf(mail)}><Icon name="external" />Open in my mail app</a>
            <button type="button" className="btn btn-small" aria-label={`Download .eml: the e-mail about ${refNo}`} onClick={download}><Icon name="file" />Download .eml</button>
          </>
        )}
      </div>
      <FormError failure={failure} />
      <LiveText>{text}</LiveText>
    </div>
  );
}
