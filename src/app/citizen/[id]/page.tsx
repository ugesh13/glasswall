import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ClosureView } from "@/components/audit-card";
import { CaseHead, CaseTimeline } from "@/components/case-detail";
import { Who } from "@/components/chips";
import { OfficeSection } from "@/components/office-card";
import { AnswerForm, ReopenButton, VerifyButtons } from "@/components/forms/citizen-actions";
import { pageSession } from "@/lib/auth/guards";
import { now } from "@/lib/clock";
import { withDb } from "@/lib/db";
import { formatDate, formatSpan, refSlug } from "@/lib/format";
import { LEVEL, PRIORITY, STATUS } from "@/lib/labels";
import { type CaseDetail, getCase } from "@/lib/services/reads";
import { REOPEN_WINDOW, VERIFY_WINDOW } from "@/lib/services/verify";
import { Uuid } from "@/lib/validation/schemas";
import { Ready } from "@/components/forms/ready";

export const metadata: Metadata = { title: "My complaint" };
export const dynamic = "force-dynamic";

export default async function CitizenCase({ params }: { params: Promise<{ id: string }> }) {
  const id = Uuid.safeParse((await params).id);
  if (!id.success) notFound();
  const { claims } = await pageSession(`/citizen/${id.data}`, "citizen");
  const c = await withDb((db) => db.asUser(claims, async (tx) => getCase(tx, await now(tx), id.data)));
  if (!c) notFound();
  return (
    <div className="wrap">
      <CaseHead c={c} back={<p><Link href="/citizen" className="link inline-flex min-h-11 items-center">All my complaints</Link></p>} />
      <div className="grid items-start gap-x-14 gap-y-14 lg:grid-cols-[1.35fr_1fr]">
        <aside aria-label="What you can do" aria-live="polite" className="lg:sticky lg:top-32 lg:order-2"><Panel c={c} /></aside>
        <div className="grid min-w-0 gap-14">
          <section aria-labelledby="yours" className="grid gap-3">
            <h2 id="yours" className="text-lg">What you wrote</h2>
            <p className="prose-width whitespace-pre-line">{c.description}</p>
            <p className="text-sm text-muted">Priority: {PRIORITY[c.priority]?.toLowerCase()}. The public never sees this text. <Link href={`/case/${refSlug(c.refNo)}`} className="link">See the public page of this case</Link></p>
          </section>
          <OfficeSection c={c} />
          <section aria-labelledby="did" className="grid gap-6"><h2 id="did" className="text-lg">What happened</h2><CaseTimeline c={c} /></section>
        </div>
      </div>
    </div>
  );
}

function Panel({ c }: { c: CaseDetail }) {
  const latest = c.closures[0];
  if (c.status === "awaiting_citizen_verification" && latest && c.windowStart !== null) {
    return (
      <Box title="Is it fixed?" lead={<>The department says the work is done. Only you can confirm it. You have <strong className="num font-medium text-text">{formatSpan(c.windowStart + VERIFY_WINDOW - c.now)}</strong> left to answer. After that the case is closed as “not proven”.</>}>
        <Ready><VerifyButtons caseId={c.id} /></Ready>
        <ClosureView closure={latest} />
      </Box>
    );
  }
  if (c.status === "pending_citizen_info") {
    const question = c.events.findLast((e) => e.type === "info_requested")?.payload.question;
    return (
      <Box title="The officer has a question" lead="The clock is paused until you answer.">
        <blockquote className="rounded-md border border-line bg-alt p-4">{typeof question === "string" ? question : "Please give more details."}</blockquote>
        <Ready><AnswerForm caseId={c.id} /></Ready>
      </Box>
    );
  }
  if (c.status === "resolved_confirmed" && c.provenAt !== null) {
    const reopened = c.events.some((e) => e.type === "verified_reject" && e.payload.afterConfirm === true);
    const until = c.provenAt + REOPEN_WINDOW;
    const open = !reopened && c.now <= until;
    return (
      <Box title="Proven resolved" lead={`You confirmed the fix on ${formatDate(c.provenAt)}. That is the only way a case can get this status.`}>
        {open ? <><p>Did the problem come back? You can reopen this case once, until {formatDate(until)}.</p><Ready><ReopenButton caseId={c.id} /></Ready></> : <p className="text-muted">{reopened ? "This case was already reopened once after a confirmation." : "The 14 days to reopen this case have passed."} If the problem is back, file a new complaint.</p>}
      </Box>
    );
  }
  const level = LEVEL[c.level];
  return (
    <Box title={STATUS[c.status].label} lead={STATUS[c.status].means}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="text-muted">Held by</dt><dd><Who name={c.owner} /></dd>
        {level && <><dt className="text-muted">Escalated to</dt><dd>{level.name}</dd></>}
        {c.reopenCount > 0 && <><dt className="text-muted">You rejected</dt><dd>{c.reopenCount === 1 ? "one closure" : `${c.reopenCount} closures`}</dd></>}
      </dl>
      {c.status === "closed_unverified" && <p>Nobody answered within 7 days, so this case counts as “not proven” on the public scoreboard. If the problem is still there, file a new complaint.</p>}
      {c.status !== "closed_unverified" && <p className="text-muted">Nothing to do for you now. If the time limit is missed, the case moves up by itself.</p>}
      {latest && <ClosureView closure={latest} />}
    </Box>
  );
}

const Box = ({ title, lead, children }: { title: string; lead: ReactNode; children: ReactNode }) => (
  <div className="panel grid gap-5"><div className="grid gap-2"><h2 className="text-lg">{title}</h2><p className="text-muted">{lead}</p></div>{children}</div>
);
