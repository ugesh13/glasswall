import { formatDateTime } from "@/lib/format";
import { LEVEL, type Tone } from "@/lib/labels";
import type { DraftRow } from "@/lib/services/drafts";
import { DraftActions } from "./forms/draft-actions";
import { Ready } from "./forms/ready";

const STATUS: Record<DraftRow["status"], { label: string; tone: Tone }> = {
  draft: { label: "Waiting for approval", tone: "unproven" }, approved: { label: "Approved", tone: "info" }, sent: { label: "Sent", tone: "proven" }, blocked: { label: "Approved, not sent", tone: "quiet" },
};

export function DraftList({ drafts, testAddress }: { drafts: DraftRow[]; testAddress: string | null }) {
  return (
    <ul className="grid gap-4">
      {drafts.map((d) => (
        <li key={d.id} className="panel grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><p className="font-medium">{d.office}</p><p className="text-sm text-muted"><span className="num">{d.refNo}</span>, {LEVEL[d.level]?.name.toLowerCase()}, {formatDateTime(d.at)}</p></div>
            <span className={`chip tone-${STATUS[d.status].tone}`}>{STATUS[d.status].label}</span>
          </div>
          {d.reason && <p>{d.reason}</p>}
          {!d.hasAddress && <p className="text-muted">No public e-mail address found for this office.</p>}
          <details><summary className="link inline-flex min-h-11 items-center">Read the e-mail</summary><p className="pb-2 font-medium">{d.subject}</p><p className="rounded-md bg-alt p-4 break-words whitespace-pre-line">{d.body}</p></details>
          <Ready><DraftActions id={d.id} subject={d.subject} body={d.body} refNo={d.refNo} open={d.status === "draft" || d.status === "blocked"} testAddress={testAddress} /></Ready>
        </li>
      ))}
    </ul>
  );
}
