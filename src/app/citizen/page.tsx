import type { Metadata } from "next";
import Link from "next/link";
import { EscalationBadge, SlaChip, StatusChip } from "@/components/chips";
import { DeleteMyData } from "@/components/forms/citizen-actions";
import { Ready } from "@/components/forms/ready";
import { Icon } from "@/components/icon";
import { PageHead } from "@/components/page-head";
import { pageSession } from "@/lib/auth/guards";
import { type Ms, now } from "@/lib/clock";
import { withDb } from "@/lib/db";
import { formatAgo, formatSpan } from "@/lib/format";
import { eventForCitizen } from "@/lib/labels";
import { type Search, searchOf } from "@/lib/public-read";
import { type CaseListItem, listMine, NEEDS_CITIZEN } from "@/lib/services/reads";

export const metadata: Metadata = { title: "My complaints" };
export const dynamic = "force-dynamic";

export default async function MyComplaints({ searchParams }: { searchParams: Search }) {
  const { claims } = await pageSession("/citizen", "citizen");
  const { cursor } = await searchOf(searchParams);
  const { at, items, nextCursor } = await withDb((db) => db.asUser(claims, async (tx) => { const at = await now(tx); return { at, ...(await listMine(tx, at, { cursor: cursor ?? null })) }; }));
  const waiting = items.filter((c) => NEEDS_CITIZEN.includes(c.status));
  const rest = items.filter((c) => !NEEDS_CITIZEN.includes(c.status));
  return (
    <div className="wrap">
      <div className="flex flex-wrap items-end justify-between gap-x-8 pb-10">
        <div className="[&>div]:pb-0"><PageHead title="My complaints"><p>{waiting.length === 0 ? "Nothing is waiting for your answer." : waiting.length === 1 ? "One case is waiting for your answer." : `${waiting.length} cases are waiting for your answer.`}</p></PageHead></div>
        <Link href="/citizen/new" className="btn btn-main mt-6">File a complaint</Link>
      </div>

      {items.length === 0 && (
        <div className="panel grid justify-items-start gap-4"><p>You have not filed anything yet. The form has ready-made examples, so you can try it in a minute.</p><Link href="/citizen/new" className="btn">File your first complaint</Link></div>
      )}
      <div className="grid gap-12">
        {waiting.length > 0 && <CaseList title="Waiting for you" items={waiting} now={at} />}
        {rest.length > 0 && <CaseList title={waiting.length > 0 ? "Everything else" : "All cases"} items={rest} now={at} />}
      </div>
      {(cursor || nextCursor) && (
        <nav aria-label="More complaints" className="flex gap-3 pt-6">
          {cursor && <Link href="/citizen" prefetch={false} className="btn btn-small">Back to the newest</Link>}
          {nextCursor && <Link href={`/citizen?cursor=${nextCursor}`} prefetch={false} className="btn btn-small">Older complaints</Link>}
        </nav>
      )}

      <section aria-labelledby="data" className="prose-width grid gap-4 pt-20">
        <h2 id="data" className="text-xl">Your data</h2>
        <p className="text-muted">Download everything stored about this demo person, or delete what you typed. <Link href="/privacy" className="link">Privacy notice</Link></p>
        <Ready><DeleteMyData><a href="/api/me/export" download="glass-wall-my-data.json" className="btn">Download my data</a></DeleteMyData></Ready>
      </section>
    </div>
  );
}

function CaseList({ title, items, now }: { title: string; items: CaseListItem[]; now: Ms }) {
  return (
    <section aria-label={title} className="grid gap-4">
      <h2 className="text-lg">{title}</h2>
      <ul className="window">
        {items.map((c) => {
          const last = eventForCitizen(c.lastEvent);
          return (
            <li key={c.id} className="relative grid gap-3 transition-colors hover:bg-white/5 md:grid-cols-[1fr_auto] md:items-center md:gap-8">
              <div className="grid min-w-0 gap-1">
                <h3 className="text-base font-medium"><Link href={`/citizen/${c.id}`} prefetch={false} className="break-words after:absolute after:inset-0">{c.title}</Link></h3>
                <p className="text-sm text-muted"><span className="num">{c.refNo}</span>, {c.department}</p>
                <p className="flex items-start gap-2 text-sm text-muted"><Icon name={last.icon} size={14} className="mt-1 shrink-0" />{last.text}, {formatAgo(c.lastEventAt, now)}</p>
              </div>
              <div className="flex flex-wrap gap-2 md:max-w-88 md:justify-end"><Chips c={c} now={now} /></div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Only what still matters: the answer that is due, or the running clock. A finished case needs neither. */
function Chips({ c, now }: { c: CaseListItem; now: Ms }) {
  if (c.answerBy !== null) return <><span className="chip tone-unproven"><Icon name="eye" size={14} />Is it fixed?</span><span className="chip tone-quiet"><Icon name="clock" size={14} />{formatSpan(c.answerBy - now)} left to answer</span></>;
  if (c.status === "pending_citizen_info") return <span className="chip tone-unproven"><Icon name="ask" size={14} />The officer has a question</span>;
  if (c.sla.stopped) return <StatusChip status={c.status} />;
  return <><StatusChip status={c.status} /><SlaChip sla={c.sla} /><EscalationBadge level={c.level} /></>;
}
