import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClosureView } from "@/components/audit-card";
import { CaseHead, CaseTimeline } from "@/components/case-detail";
import { CustodyBar } from "@/components/custody-bar";
import { Acknowledge, ClosureForm, type Colleague, OverrideAudit, PassOn, RequestInfo, TakeCase } from "@/components/forms/officer-actions";
import { DraftList } from "@/components/draft-list";
import { Ready } from "@/components/forms/ready";
import { Icon } from "@/components/icon";
import { OfficeSection } from "@/components/office-card";
import { Notice } from "@/components/page-head";
import { pageSession } from "@/lib/auth/guards";
import { now } from "@/lib/clock";
import { withDb } from "@/lib/db";
import { env } from "@/lib/env";
import { formatSpan, refSlug } from "@/lib/format";
import { LEVEL, PRIORITY } from "@/lib/labels";
import { mailState } from "@/lib/mail";
import type { SessionUser } from "@/lib/services/case-row";
import { listDrafts } from "@/lib/services/drafts";
import { closureExamples, type Example } from "@/lib/services/examples";
import { type CaseDetail, getCase, listColleagues } from "@/lib/services/reads";
import { VERIFY_WINDOW } from "@/lib/services/verify";
import { type StaffAction, staffActions, verdictOf } from "@/lib/state-machine";
import { Uuid } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Case" };
export const dynamic = "force-dynamic";

export default async function OfficerCase({ params }: { params: Promise<{ id: string }> }) {
  const id = Uuid.safeParse((await params).id);
  if (!id.success) notFound();
  const { claims, user } = await pageSession(`/officer/${id.data}`, "officer", "supervisor");
  const found = await withDb(async (db) => {
    const read = await db.asUser(claims, async (tx) => ({ c: await getCase(tx, await now(tx), id.data), colleagues: await listColleagues(tx), drafts: await listDrafts(tx, env().NEXT_PUBLIC_SITE_URL, { caseId: id.data }) }));
    return read.c && { c: read.c, colleagues: read.colleagues, drafts: read.drafts, examples: await db.asApp((tx) => closureExamples(tx, read.c!)) };
  });
  if (!found) notFound();
  const { c, drafts } = found;
  const older = c.closures.slice(1);
  return (
    <div className="wrap">
      <CaseHead c={c} back={<p><Link href="/officer" className="link inline-flex min-h-11 items-center">Case queue</Link></p>} />
      <div className="grid items-start gap-x-14 gap-y-14 lg:grid-cols-[1.35fr_1fr]">
        <aside aria-label="Your next step" aria-live="polite" className="lg:order-2"><Panel {...found} user={user} /></aside>
        <div className="grid min-w-0 gap-14">
          <section aria-labelledby="wrote" className="grid gap-3">
            <h2 id="wrote" className="text-lg">What the citizen wrote</h2>
            <p className="prose-width whitespace-pre-line">{c.description}</p>
            <p className="text-sm text-muted">{c.channel === "phone" && "Reported by voice. "}Priority: {PRIORITY[c.priority]?.toLowerCase()}. <Link href={`/case/${refSlug(c.refNo)}`} className="link">See the public page of this case</Link></p>
          </section>
          <OfficeSection c={c} />
          {drafts.length > 0 && <section aria-labelledby="mails" className="grid gap-5"><h2 id="mails" className="text-lg">E-mails to the responsible office</h2><DraftList drafts={drafts} mail={mailState()} /></section>}
          <section aria-labelledby="held" className="grid gap-5"><h2 id="held" className="text-lg">Who held it</h2><CustodyBar custody={c.custody} events={c.events} filedAt={c.filedAt} now={c.now} /></section>
          <section aria-labelledby="did" className="grid gap-6"><h2 id="did" className="text-lg">What happened</h2><CaseTimeline c={c} /></section>
          {older.length > 0 && <section aria-labelledby="older" className="grid gap-8"><h2 id="older" className="text-lg">Earlier closures</h2>{older.map((x) => <ClosureView key={x.id} closure={x} />)}</section>}
        </div>
      </div>
    </div>
  );
}

const PREFILL = ["closure_returned", "closure_submitted"];

function Panel({ c, colleagues, examples, user }: { c: CaseDetail; colleagues: Colleague[]; examples: Example[]; user: SessionUser }) {
  const latest = c.closures[0];
  const actions = staffActions({ status: c.status, ownerId: c.ownerId, viewerId: user.id, viewerRole: user.role, lastVerdict: latest ? verdictOf(latest.audit?.verdict ?? null, latest.at, c.now) : null, unacknowledgedEscalation: c.escalations.some((e) => !e.acknowledged) });
  const can = (a: StaffAction) => actions.includes(a);
  const alert = can("acknowledge") ? c.escalations.findLast((e) => !e.acknowledged) : undefined;
  const again = latest && PREFILL.includes(c.status) ? latest : null;
  const passOn = { caseId: c.id, colleagues, ownerId: c.ownerId, viewerId: user.id };
  const { title, lead } = nextStep(c, can, c.ownerId === user.id);
  return (
    <div className="panel grid gap-5">
      <div className="grid gap-2"><h2 className="text-lg">{title}</h2><p className="text-muted">{lead}</p></div>
      <Ready>
        {alert && <Notice tone="breach" icon={<Icon name="up" />}><p className="font-medium">Escalated to the {LEVEL[alert.level]?.name.toLowerCase()}</p>{alert.notice && <p>{alert.notice}</p>}<div className="pt-2"><Acknowledge caseId={c.id} /></div></Notice>}
        {can("assign_self") && <TakeCase caseId={c.id} />}
        {latest && <ClosureView closure={latest} />}
        {can("submit_closure") && (
          <section aria-labelledby="close" className="grid gap-4 border-t border-line pt-5">
            <h3 id="close" className="text-base font-medium">{again ? "Write it again, with facts" : "Close this case"}</h3>
            <ClosureForm key={latest?.attempt ?? 0} caseId={c.id} examples={examples} first={again ? { remark: again.remark, evidenceType: again.evidenceType as Example["sample"]["evidenceType"], evidenceNote: again.evidenceNote ?? "" } : { remark: "", evidenceType: "none", evidenceNote: "" }} />
          </section>
        )}
        {(can("request_info") || can("handoff") || can("reassign") || can("override")) && (
          <div className="-mb-5">
            {can("override") && <OverrideAudit caseId={c.id} />}
            {can("request_info") && <RequestInfo caseId={c.id} />}
            {can("reassign") && <PassOn key={`r${c.ownerId}`} {...passOn} mode="reassign" />}
            {can("handoff") && <PassOn key={`h${c.ownerId}`} {...passOn} mode="handoff" />}
          </div>
        )}
      </Ready>
    </div>
  );
}

function nextStep(c: CaseDetail, can: (a: StaffAction) => boolean, mine: boolean): { title: string; lead: string } {
  const left = c.windowStart === null ? "" : formatSpan(c.windowStart + VERIFY_WINDOW - c.now);
  switch (c.status) {
    case "filed": return { title: "Nobody holds this case yet", lead: "The clock has been running since it was filed." };
    case "pending_citizen_info": return { title: "Waiting for the citizen", lead: "The clock is paused until the citizen answers your question." };
    case "awaiting_citizen_verification": return { title: "The citizen decides now", lead: `The clock has stopped. The citizen has ${left} left to answer. Nobody in the department can mark this case as resolved.` };
    case "resolved_confirmed": return { title: "Proven resolved", lead: "The citizen confirmed the fix. There is nothing left to do." };
    case "closed_unverified": return { title: "Closed, not proven", lead: "The citizen did not answer within 7 days. The case does not count as resolved." };
    default: break;
  }
  if (!mine) return { title: `${c.owner ?? "Nobody"} holds this case`, lead: can("reassign") ? "Only the holder can close it. You can assign it to someone else." : "Only the holder can work on it." };
  if (c.status === "closure_returned") return { title: "The audit returned your closure", lead: "Say exactly what was done and add evidence. If the audit is wrong, you can override it with a reason." };
  if (c.status === "closure_submitted") return { title: "The audit gave no answer", lead: "Your closure is saved, but it was not approved. The reason stands below. You can submit it again later." };
  if (c.status === "rejected_reopened") return { title: "The citizen says it is not fixed", lead: "The time limit is half as long now. Find out what is still wrong before you close it again." };
  return { title: "You hold this case", lead: "A closure is a claim. The audit reads it first, then the citizen decides." };
}
