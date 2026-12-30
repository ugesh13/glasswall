import type { Metadata } from "next";
import { FlagDecision, ResetDemo, SweepButton, TimeMachine } from "@/components/forms/admin-actions";
import { DraftList } from "@/components/draft-list";
import { Ready } from "@/components/forms/ready";
import { Icon } from "@/components/icon";
import { Notice, PageHead } from "@/components/page-head";
import { TableScroll } from "@/components/table-scroll";
import { CallSimulator } from "@/components/voice/call-simulator";
import { pageSession } from "@/lib/auth/guards";
import { now } from "@/lib/clock";
import { withDb } from "@/lib/db";
import { env } from "@/lib/env";
import { formatCount, formatDate, formatDateTime, formatSpan } from "@/lib/format";
import { FLOOD_MIN, INTEGRITY_KINDS, type IntegrityKind } from "@/lib/integrity";
import { INTEGRITY } from "@/lib/labels";
import { mailState } from "@/lib/mail";
import { auditsToday } from "@/lib/services/audit-budget";
import { listDrafts } from "@/lib/services/drafts";
import { type IntegrityRow, listIntegrity, nearMiss } from "@/lib/services/admin";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

const DECISION = { open: "Open", dismissed: "Dismissed", confirmed: "Confirmed" } as const;

export default async function Admin() {
  const { claims } = await pageSession("/admin", "admin");
  const { at, offset, flags, near, drafts, audits } = await withDb(async (db) => ({ drafts: await db.asUser(claims, (tx) => listDrafts(tx, env().NEXT_PUBLIC_SITE_URL, { limit: 5 })), ...(await db.asApp(async (tx) => {
    const [row] = await tx.query<{ offset: number }>("select clock_offset_seconds::float8 as offset from app_settings where id = 1");
    return { at: await now(tx), offset: (row?.offset ?? 0) * 1000, flags: await listIntegrity(tx), near: await nearMiss(tx), audits: await auditsToday(tx) };
  })) }));
  return (
    <div className="wrap">
      <PageHead title="Admin"><p>Move the demo clock, and look at signs of manipulation.</p><p>AI audits left today: <span className="num font-semibold text-navy">{formatCount(Math.max(0, env().AUDIT_DAILY_CAP - audits))}</span>. The count starts again at 05:30 IST.</p></PageHead>
      <div className="grid gap-6 lg:grid-cols-[1.75fr_1fr_1fr]">
        {env().DEMO_MODE && (
          <section aria-labelledby="time" className="panel grid content-start gap-5 border-2 !border-unproven">
            <div className="grid gap-1">
              <h2 id="time" className="text-lg">Time machine</h2>
              <p className="num pt-2 text-xl font-medium">{formatDateTime(at)}</p>
              <p className="text-muted">{offset > 0 ? `Simulated. ${formatSpan(offset)} ahead of real time, for every visitor.` : "Real time, Indian time zone."}</p>
            </div>
            <Ready><TimeMachine ahead={offset > 0} /></Ready>
          </section>
        )}
        <section aria-labelledby="sweep" className="panel grid content-start gap-5">
          <div className="grid gap-2"><h2 id="sweep" className="text-lg">Deadline check</h2><p className="text-muted">Runs by itself every 30 minutes, when the clock moves and when an officer opens the queue. Use this button only for debugging.</p></div>
          <Ready><SweepButton /></Ready>
        </section>
        {env().DEMO_MODE && (
          <section aria-labelledby="reset" className="panel grid content-start gap-5">
            <div className="grid gap-2"><h2 id="reset" className="text-lg">Start again</h2><p className="text-muted">Puts all example cases back. Do this before you show the demo.</p></div>
            <Ready><ResetDemo /></Ready>
          </section>
        )}
      </div>

      <section aria-labelledby="mails" className="grid gap-6 pt-20">
        <div className="prose-width grid gap-2"><h2 id="mails" className="text-xl">E-mails to the responsible offices</h2><p className="text-muted">Every escalation writes one e-mail and stops there. A person approves it. {mailState().connected ? "In this demo it can only go to the team’s own test address." : "Nothing is sent, because no mail service is connected."} These are the newest five.</p></div>
        {drafts.length === 0 ? <p className="panel">No escalation has written an e-mail yet.</p> : <DraftList drafts={drafts} mail={mailState()} />}
      </section>

      {env().DEMO_MODE && (
        <section aria-labelledby="calls" className="grid gap-6 pt-20">
          <div className="prose-width grid gap-2"><h2 id="calls" className="text-xl">Simulate a call</h2><p className="text-muted">Plays a written conversation through the same helpline as the page <a href="/call" className="link">Call</a>. Nobody is phoned, and no microphone is used.</p></div>
          <Ready><CallSimulator /></Ready>
        </section>
      )}

      <section aria-labelledby="integrity" className="grid gap-6 pt-20">
        <div className="prose-width grid gap-2"><h2 id="integrity" className="text-xl">False reports and manipulation</h2><p className="text-muted">A flag is a reason to look. It is not a finding. Nothing is blocked or punished automatically.</p></div>
        <dl className="window sm:grid-cols-2 xl:grid-cols-4">
          {INTEGRITY_KINDS.map((k) => (
            <div key={k} className="grid content-start gap-2">
              <dt className="flex items-start gap-2 font-medium"><Icon name={INTEGRITY[k].icon} className="mt-1 shrink-0 text-unproven" />{INTEGRITY[k].name}</dt>
              <dd className="num order-first text-2xl font-medium">{flags.filter((f) => f.kind === k && f.status === "open").length}</dd>
              <dd className="text-sm text-muted">{INTEGRITY[k].means}</dd>
            </div>
          ))}
        </dl>
        {flags.length === 0 ? <p className="panel">Nothing has been flagged.</p> : <Flags flags={flags} />}
        {near && (
          <Notice tone="proven" icon={<Icon name="check" />}>
            <p className="font-medium">Looked at, and not flagged</p>
            <p><span className="num">{near.subject}</span> filed {near.count} complaints within {near.hours <= 1 ? "an hour" : `${near.hours} hours`} (<span className="num">{near.refs.join(", ")}</span>), about {near.categories === near.count ? "a different problem each time" : `${near.categories} different kinds of problem`}. Only {FLOOD_MIN} or more near-equal complaints count as a flood.</p>
          </Notice>
        )}
      </section>
    </div>
  );
}

function Flags({ flags }: { flags: IntegrityRow[] }) {
  return (
    <TableScroll name="Integrity flags">
      <table className="table min-w-[64rem]">
        <caption className="sr-only">Integrity flags</caption>
        <thead><tr><th scope="col">Flag</th><th scope="col">About</th><th scope="col">Evidence</th><th scope="col">When</th><th scope="col">Decision</th></tr></thead>
        <tbody>
          {flags.map((f) => {
            const label = INTEGRITY[f.kind as IntegrityKind];
            return (
              <tr key={f.id} className="align-top">
                <th scope="row" className="min-w-52"><span className="flex items-start gap-2 text-base font-medium text-text"><Icon name={label?.icon ?? "flag"} className="mt-1 shrink-0 text-unproven" />{label?.name ?? f.kind}</span></th>
                <td className="num whitespace-nowrap">{f.subject}</td>
                <td className="min-w-72"><p>{evidence(f)}</p><p className="text-sm text-muted"><span className="num">{f.refs.join(", ")}</span>{f.count > f.refs.length ? ` and ${formatCount(f.count - f.refs.length)} more` : ""}</p></td>
                <td className="whitespace-nowrap">{formatDate(f.at.getTime())}</td>
                <td>{f.status === "open" ? <Ready><FlagDecision id={f.id} name={`${label?.name ?? f.kind}, ${f.subject}`} /></Ready> : <span className="chip tone-quiet"><Icon name={f.status === "confirmed" ? "flag" : "check"} size={14} />{DECISION[f.status]}</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableScroll>
  );
}

function evidence(f: IntegrityRow): string {
  switch (f.kind) {
    case "SELF_CONFIRM": return `Closed and confirmed in the same browser, ${formatSpan(f.score * 1000)} apart`;
    case "BURST_REJECTION": return `${f.score} rejections within 30 minutes`;
    default: return `${f.score} near-equal complaints, for example “${f.snippet}”`;
  }
}
