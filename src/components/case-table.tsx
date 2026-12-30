import Link from "next/link";
import { formatDate, refSlug } from "@/lib/format";
import type { PublicCase } from "@/lib/services/public";
import { EscalationBadge, SlaChip, StatusChip, Who } from "./chips";
import { TableScroll } from "./table-scroll";

export function PublicCaseTable({ cases, caption }: { cases: readonly PublicCase[]; caption: string }) {
  return (
    <TableScroll name={caption}>
      <table className="table min-w-[58rem]">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">Case</th><th scope="col">Filed</th><th scope="col">Status</th><th scope="col">Time limit</th><th scope="col">Held by</th></tr></thead>
        <tbody>
          {cases.map((c) => (
            <tr key={c.refNo}>
              {/* The link says what the case is about. Its number is 18 capitals and figures long and hard to read. */}
              <th scope="row" className="min-w-56"><Link href={`/case/${refSlug(c.refNo)}`} prefetch={false} className="link text-base">{c.category}, {c.zone}</Link><span className="mt-0.5 block font-normal whitespace-nowrap">{c.refNo}</span></th>
              <td className="whitespace-nowrap">{formatDate(c.filedAt)}</td>
              <td><div className="flex flex-wrap gap-1.5"><StatusChip status={c.status} /><EscalationBadge level={c.level} /></div></td>
              <td><SlaChip sla={c.sla} /></td>
              <td><Who name={c.owner} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}
