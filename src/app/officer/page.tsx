import type { Metadata } from "next";
import Link from "next/link";
import { EscalationBadge, SlaChip, StatusChip, Who } from "@/components/chips";
import { PageHead } from "@/components/page-head";
import { pageSession } from "@/lib/auth/guards";
import { withDb } from "@/lib/db";
import { eventLabel } from "@/lib/labels";
import { type Search, searchOf } from "@/lib/public-read";
import { loadQueue } from "@/lib/services/queue";
import type { QueueTab } from "@/lib/services/reads";

export const metadata: Metadata = { title: "Case queue" };
export const dynamic = "force-dynamic";

const TABS: { tab: QueueTab; label: string; empty: string; supervisor?: true }[] = [
  { tab: "escalations", label: "Escalations", empty: "No escalation is waiting for you.", supervisor: true },
  { tab: "mine", label: "My cases", empty: "You hold no open cases. Take one from the unassigned list." },
  { tab: "unassigned", label: "Unassigned", empty: "Every case in your department has an officer." },
  { tab: "department", label: "Whole department", empty: "No open cases in your department.", supervisor: true },
];

export default async function Queue({ searchParams }: { searchParams: Search }) {
  const session = await pageSession("/officer", "officer", "supervisor");
  const { tab: wanted, cursor } = await searchOf(searchParams);
  const supervisor = session.user.role === "supervisor";
  const { tab, items, nextCursor } = await withDb((db) => loadQueue(db, session, wanted ?? (supervisor ? "escalations" : "mine"), cursor));
  const tabs = TABS.filter((t) => supervisor || !t.supervisor);
  const current = TABS.find((t) => t.tab === tab)!;
  return (
    <div className="wrap">
      <PageHead title="Case queue"><p>The case with the most time used comes first.</p></PageHead>
      <nav aria-label="Queues" className="mb-5 overflow-x-auto border-b border-line">
        <ul className="flex">{tabs.map((t) => (
          <li key={t.tab}><Link href={`/officer?tab=${t.tab}`} prefetch={false} scroll={false} aria-current={t.tab === tab ? "page" : undefined} className={`inline-flex min-h-12 items-center border-b-2 px-4 whitespace-nowrap ${t.tab === tab ? "border-proven font-medium" : "border-transparent text-muted hover:text-text"}`}>{t.label}</Link></li>
        ))}</ul>
      </nav>
      {items.length === 0 ? <p className="panel">{cursor ? "No more cases on this page." : current.empty}</p> : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label={`${current.label}, scrolls sideways on small screens`}>
          <table className="table min-w-[62rem]">
            <caption className="sr-only">{current.label}</caption>
            <thead><tr><th scope="col">Case</th><th scope="col">Time limit</th><th scope="col">Status</th><th scope="col">Held by</th><th scope="col">Last step</th></tr></thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="min-w-64"><Link href={`/officer/${c.id}`} prefetch={false} className="link text-base break-words">{c.title}</Link><span className="num mt-0.5 block text-sm font-normal whitespace-nowrap">{c.refNo}{c.priority === "urgent" ? <span className="font-sans">, urgent</span> : null}</span></th>
                  <td><SlaChip sla={c.sla} /></td>
                  <td><div className="flex flex-wrap gap-1.5"><StatusChip status={c.status} /><EscalationBadge level={c.level} /></div></td>
                  <td><Who name={c.owner} /></td>
                  <td className="min-w-52 text-sm text-muted">{eventLabel(c.lastEvent).text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(cursor || nextCursor) && (
        <nav aria-label="More cases" className="flex gap-3 pt-5">
          {cursor && <Link href={`/officer?tab=${tab}`} prefetch={false} className="btn btn-small">Back to the top</Link>}
          {nextCursor && <Link href={`/officer?tab=${tab}&cursor=${nextCursor}`} prefetch={false} className="btn btn-small">Next 20 cases</Link>}
        </nav>
      )}
    </div>
  );
}
