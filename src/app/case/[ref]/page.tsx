import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EscalationBadge, SlaChip, StatusChip } from "@/components/chips";
import { CustodyBar } from "@/components/custody-bar";
import { PageHead } from "@/components/page-head";
import { Timeline } from "@/components/timeline";
import { now } from "@/lib/clock";
import { formatDate, formatDateTime, refSlug } from "@/lib/format";
import { STATUS } from "@/lib/labels";
import { publicRead } from "@/lib/public-read";
import { publicCase } from "@/lib/services/public";
import { RefNo } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ ref: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ref = RefNo.safeParse(decodeURIComponent((await params).ref));
  return { title: ref.success ? `Case ${refSlug(ref.data)}` : "Case not found", robots: { index: false } };
}

export default async function CasePage({ params }: Props) {
  const ref = RefNo.safeParse(decodeURIComponent((await params).ref));
  if (!ref.success) notFound();
  const found = await publicRead(async (tx) => {
    const at = await now(tx);
    const data = await publicCase(tx, at, ref.data);
    return data && { at, ...data };
  });
  if (!found) notFound();
  const { at, case: c, custody, timeline } = found;
  return (
    <div className="wrap">
      <PageHead title={<span className="num text-[min(1.75rem,8vw)] whitespace-nowrap tracking-tight md:text-2xl">{c.refNo}</span>}>
        <p>{c.category}, {c.zone}. Filed on {formatDate(c.filedAt)} with the <Link href={`/scoreboard/${c.deptCode}`} className="link">{c.department}</Link>.</p>
        <div className="flex flex-wrap gap-2 text-text">
          <StatusChip status={c.status} /><SlaChip sla={c.sla} /><EscalationBadge level={c.level} />
        </div>
        <p className="text-base">{STATUS[c.status].means}{c.reopenCount > 0 ? ` Rejected by the citizen ${c.reopenCount === 1 ? "once" : `${c.reopenCount} times`} so far.` : ""}</p>
      </PageHead>

      <section aria-labelledby="held" className="grid gap-5">
        <h2 id="held" className="text-xl">Who held it</h2>
        <CustodyBar custody={custody} events={timeline} filedAt={c.filedAt} now={at} />
      </section>

      <section aria-labelledby="did" className="grid gap-6 pt-16">
        <h2 id="did" className="text-xl">What happened</h2>
        <Timeline now={at} rows={timeline.map((e, i) => ({ key: String(i), ...e }))} />
      </section>
      <p className="prose-width pt-12 text-sm text-muted">Names, complaint text, remarks and comments are not public. Officers appear under a code such as OFF-014. Times are Indian time on the demo clock, which now shows {formatDateTime(at)}.</p>
    </div>
  );
}
