import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { PageHead } from "@/components/page-head";
import { TableScroll } from "@/components/table-scroll";
import { ai } from "@/lib/ai";
import { env } from "@/lib/env";
import { formatCount } from "@/lib/format";
import { FLAG_NOTE, INTEGRITY, LEVEL, modelOf, PATTERN, STATUS } from "@/lib/labels";
import { INTEGRITY_KINDS } from "@/lib/integrity";
import { mailState } from "@/lib/mail";
import { BOILERPLATE_SHARE, BURST_CLOSURES, CHRONIC_BREACH_RATE, CHRONIC_MEDIAN_FACTOR, MIN_CASES, OVERRIDE_SHARE, type PatternKind, PATTERN_KINDS, REJECTION_FLOOR, SILENCE_SHARE } from "@/lib/patterns";

export const metadata: Metadata = { title: "How it works", description: "The rules behind “proven resolved”, the time limits, the escalation ladder and the safeguards." };

const p = (x: number) => `${Math.round(x * 100)}%`;
const PARTS = [["contract", "What counts as resolved"], ["time", "Time limits and escalation"], ["audit", "What the audit can and cannot do"], ["voice", "Complaints by voice"], ["manipulation", "False reports and manipulation"], ["patterns", "When a flag appears"], ["limits", "What this prototype does not do"]] as const;
const LIMITS_HOURS = [["Urgent", "48 hours", "24 hours"], ["Normal", "120 hours (5 days)", "60 hours"], ["Low", "240 hours (10 days)", "120 hours"]] as const;
const SAFEGUARDS: { risk: string; answer: string }[] = [
  { risk: "An officer writes a nice-sounding closure for work that was not done", answer: "The audit may believe it, but the case stays “not proven” until the citizen confirms." },
  { risk: "An officer overrides the audit every time", answer: "Each override needs a written reason, tells the supervisor and counts toward a public flag." },
  { risk: "A department waits for citizens to forget", answer: "Silence closes a case as “closed unverified” after 7 days. It never counts as resolved." },
  { risk: "An officer passes a case around to win time", answer: "A hand-off needs a reason and never resets the clock. Every holder is public." },
  { risk: "A citizen rejects good work out of spite", answer: "Every rejection needs a reason, and bursts of rejections are flagged for a person to check." },
  { risk: "Somebody floods the system with copies", answer: "Filing is limited to 5 complaints an hour, copies are pointed out, and floods are flagged." },
];
const RULE: Record<PatternKind, string> = {
  CHRONIC_DELAY: `More than ${p(CHRONIC_BREACH_RATE)} of cases miss the time limit, or the usual case takes over ${CHRONIC_MEDIAN_FACTOR} times as long as elsewhere.`,
  HIGH_REJECTION: `Rejections are in the top 10% and above ${p(REJECTION_FLOOR)} of closures.`,
  BOILERPLATE_CLOSURES: `${p(BOILERPLATE_SHARE)} or more of closures reuse a remark that closed at least two other cases.`,
  BURST_CLOSING: `${BURST_CLOSURES} or more closures within 10 minutes, half of them with fewer than 60 characters.`,
  OVERRIDE_HEAVY: `More than ${p(OVERRIDE_SHARE)} of closures overrode the audit.`,
  CLOSE_THEN_SILENCE: `More than ${p(SILENCE_SHARE)} of closed cases were never confirmed.`,
};

function Part({ id, title, lead, children }: { id: string; title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-6 pt-16">
      <div className="prose-width grid gap-2"><h2 id={id} className="text-xl">{title}</h2><p className="text-muted">{lead}</p></div>
      {children}
    </section>
  );
}

export const dynamic = "force-dynamic";

export default function HowItWorks() {
  const model = ai();
  return (
    <div className="wrap">
      <PageHead title="The rules behind “proven resolved”"><p>A department can say that a case is done. Only the citizen can prove it.</p></PageHead>
      <nav aria-label="On this page"><ul className="flex flex-wrap gap-x-6">{PARTS.map(([id, label]) => <li key={id}><a href={`#${id}`} className="link inline-flex min-h-11 items-center">{label}</a></li>)}</ul></nav>

      <Part id="contract" title="What counts as resolved" lead="Three states look like “closed” in an ordinary portal. Here they are kept apart.">
        <ul className="window md:grid-cols-3">
          {([["awaiting_citizen_verification", "look"], ["closed_unverified", "closed"], ["resolved_confirmed", "proven"]] as const).map(([s, picture]) => (
            <li key={s} className={`tone-${STATUS[s].tone} grid content-start gap-2`}><img src={`/photo/film-${picture}.webp`} alt="" width={1200} height={900} className="mb-3 h-auto w-full" /><h3 className="flex items-center gap-2 text-lg"><Icon name={STATUS[s].icon} size={18} className="text-(--tone)" />{STATUS[s].label}</h3><p className="text-muted">{STATUS[s].means}</p></li>
          ))}
        </ul>
        <p className="prose-width">The database itself refuses to mark a case as proven when there is no confirmation from its citizen. After a confirmation, the citizen can still reopen the case once within 14 days.</p>
      </Part>

      <Part id="time" title="Time limits and escalation" lead="The clock starts when the complaint is filed. It pauses only while the officer waits for an answer from the citizen, and stops when a closure goes to the citizen.">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <TableScroll name="Time limits per priority"><table className="table">
            <caption className="sr-only">Time limits per priority</caption>
            <thead><tr><th scope="col">Priority</th><th scope="col">Time limit</th><th scope="col">After a rejection</th></tr></thead>
            <tbody>{LIMITS_HOURS.map(([a, b, c]) => <tr key={a}><th scope="row" className="!text-base !text-text">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody>
          </table></TableScroll>
          <ol className="window">
            {[1, 2, 3].map((l) => <li key={l} className="flex items-start gap-4"><span className="chip tone-breach mt-0.5 min-w-14"><Icon name="up" size={14} />L{l}</span><span><span className="block font-medium">{LEVEL[l]!.name}</span><span className="text-muted">{LEVEL[l]!.rule}</span></span></li>)}
          </ol>
        </div>
        <p className="prose-width text-muted">The system checks deadlines by itself every 30 minutes, and each level is reached only once per round. These limits are our own simulation rules, not official ones.</p>
      </Part>

      <Part id="audit" title="What the audit can and cannot do" lead="Fixed checks run first: a remark that is too short, or word for word the same as a recent one, goes back at once. After that an AI model reads the complaint and the closure.">
        <div className="window md:grid-cols-2">
          <div className="grid content-start gap-2"><h3 className="text-lg">It can</h3><ul className="grid list-disc gap-1 pl-5 text-muted"><li>notice empty phrases and missing facts</li><li>notice a wrong place or a different problem</li><li>say which reasons it had, so the officer can improve the closure</li></ul></div>
          <div className="grid content-start gap-2"><h3 className="text-lg">It cannot</h3><ul className="grid list-disc gap-1 pl-5 text-muted"><li>see whether the work was done</li><li>close a case or prove one</li><li>approve anything when it is unavailable: the closure then stays pending</li></ul></div>
        </div>
        <p className="prose-width">{model ? <>On this site the model is <strong>{modelOf(model.model).name}</strong> ({modelOf(model.model).maker}). </> : "No AI model is connected right now, so only the fixed checks and the prepared demo audits answer. "}The prepared demo texts have saved audits by Claude Sonnet 5.6, marked “served from cache”. The site makes at most {formatCount(env().AUDIT_DAILY_CAP)} audits a day, and one visitor cannot use them all. Without an audit a closure stays unproven. It is never approved by default.</p>
        <p className="prose-width">Every audit is AI-generated and judged from text only. <Link href="/metrics" className="link">See how often it was right on our test cases</Link></p>
      </Part>

      <Part id="voice" title="Complaints by voice" lead={<>Not everybody fills in forms. The <a href="/call" className="link">helpline page</a> asks one question at a time and files the same kind of case.</>}>
        <div className="window md:grid-cols-3">
          <div className="grid content-start gap-2"><h3 className="text-lg">Fixed questions</h3><p className="text-muted">Every sentence of the helpline is written in advance. The AI model only sorts an answer into problem, place and time. It cannot file, change or close a case, whatever a caller says to it.</p></div>
          <div className="grid content-start gap-2"><h3 className="text-lg">A code instead of a login</h3><p className="text-muted">The caller gets a case number and a six-digit code. The code is worked out again when it is needed and stored nowhere.</p></div>
          <div className="grid content-start gap-2"><h3 className="text-lg">A second call decides</h3><p className="text-muted">The department&apos;s closure is read out, and the caller says yes, no or partly. A no opens the case again, moves it one level up and prepares an e-mail to the office.</p></div>
        </div>
      </Part>

      <Part id="manipulation" title="False reports and manipulation" lead="Both sides can try to cheat. The system makes cheating visible and leaves the decision to a person.">
        <TableScroll name="Risks and answers"><table className="table min-w-[40rem]">
          <caption className="sr-only">Ways to cheat and what happens then</caption>
          <thead><tr><th scope="col" className="w-[44%]">What somebody might try</th><th scope="col">What happens</th></tr></thead>
          <tbody>{SAFEGUARDS.map((s) => <tr key={s.risk}><th scope="row" className="!text-base !font-normal !text-text">{s.risk}</th><td className="text-muted">{s.answer}</td></tr>)}</tbody>
        </table></TableScroll>
        <h3 className="pt-4 text-lg">Four detectors, checked by a person</h3>
        <ul className="window sm:grid-cols-2">
          {INTEGRITY_KINDS.map((k) => <li key={k} className="grid content-start gap-1.5"><h4 className="flex items-center gap-2 font-medium"><Icon name={INTEGRITY[k].icon} className="text-unproven" />{INTEGRITY[k].name}</h4><p className="text-muted">{INTEGRITY[k].means}</p></li>)}
        </ul>
        <p className="prose-width text-muted">Nothing is punished automatically. An admin sees the evidence and dismisses or confirms the flag. These are simple rules: somebody with many accounts and patience could get around them. A real service would also need identity checks.</p>
      </Part>

      <Part id="patterns" title="When a flag appears" lead={<>Departments, officers and zones are compared once they have at least {MIN_CASES} cases. {FLAG_NOTE}</>}>
        <dl className="window sm:grid-cols-2 lg:grid-cols-3">
          {PATTERN_KINDS.map((k) => <div key={k} className="grid content-start gap-1.5"><dt className="flex items-center gap-2 font-medium"><Icon name={PATTERN[k].icon} className="text-unproven" />{PATTERN[k].name}</dt><dd className="text-muted">{RULE[k]}</dd></div>)}
        </dl>
      </Part>

      <Part id="limits" title="What this prototype does not do" lead="So nobody has to find out by accident.">
        <ul className="prose-width grid list-disc gap-2 pl-5">
          <li>It has no connection to CPGRAMS or any other government system.</li>
          <li>It does not write to any authority. Escalation notices and e-mails are drafts. A person approves an e-mail, and {mailState().connected ? "in this demo it can only go to the team’s own test address." : "nothing is sent even then, because no mail service is connected."}</li>
          <li>It has no telephone number. A call runs in the browser.</li>
          <li>It does not store photos. An officer can only refer to one.</li>
          <li>The website is in English only. The helpline also speaks Hindi{env().VOICE_HI_REVIEWED ? "." : ", but no native speaker has checked those sentences yet."}</li>
          <li>The demo&apos;s numbers come from data we made ourselves. They show that the mechanism works, not how it would do in real life. The real BBMP counts stand in their own section and are not part of the demo.</li>
        </ul>
      </Part>
    </div>
  );
}
