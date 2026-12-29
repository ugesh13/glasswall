import Link from "next/link";
import { formatDate, refSlug } from "@/lib/format";
import type { PublicCase } from "@/lib/services/public";
import { EscalationBadge, SlaChip, StatusChip } from "./chips";

export function PublicCaseTable({ cases, caption }: { cases: readonly PublicCase[]; caption: string }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={`${caption}, scrolls sideways on small screens`}>
      <table className="table min-w-[58rem]">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">Case</th><th scope="col">Category</th><th scope="col">Filed</th><th scope="col">Status</th><th scope="col">Time limit</th><th scope="col">Held by</th></tr></thead>
        <tbody>
          {cases.map((c) => (
            <tr key={c.refNo}>
              <th scope="row"><Link href={`/case/${refSlug(c.refNo)}`} prefetch={false} className="link num whitespace-nowrap">{c.refNo}</Link></th>
              <td className="min-w-44">{c.category}, {c.zone}</td>
              <td className="whitespace-nowrap">{formatDate(c.filedAt)}</td>
              <td><div className="flex flex-wrap gap-1.5"><StatusChip status={c.status} /><EscalationBadge level={c.level} /></div></td>
              <td><SlaChip sla={c.sla} /></td>
              <td className="num whitespace-nowrap">{c.owner ?? "Nobody"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
