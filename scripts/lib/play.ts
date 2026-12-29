/** Plays one plan forward in time and records what the website would have stored. Escalations come
 *  from the real engine (src/lib/escalation.ts) and audits from the real auditor's saved answers. */
import { type AuditInput, auditHash } from "../../src/lib/auditor/input";
import type { AuditResult } from "../../src/lib/auditor/schema";
import { DAY, HOUR, SECOND } from "../../src/lib/clock";
import { computeEscalations, escalationNotice, LEVEL_NAMES, rejectionLevel } from "../../src/lib/escalation";
import { explainFor, redate } from "../../src/lib/remark-dates";
import { budgetMs } from "../../src/lib/sla";
import type { Status } from "../../src/lib/state-machine";
import { remarkKey } from "../../src/lib/text";
import { type CycleFacts } from "./oracle";
import type { Closing, Plan } from "./plan";
import { DEPARTMENTS, headOf, idFor, type Person, SLA_HOURS, supervisorOf } from "./reference";
import { isFake } from "./texts";

export interface AuditJob { hash: string; input: AuditInput; labelled: boolean; plan: Plan }
export type Lookup = (job: AuditJob) => AuditResult | undefined;

export interface EventRow { event_type: string; actor_id: string | null; actor_role: string; payload: Record<string, unknown>; at: number }
export interface HandoffRow { from: string | null; to: string; kind: "assign" | "handoff" | "reopen" | "escalation"; reason: string; at: number }
export interface AuditRow extends AuditResult { hash: string; at: number; precheck: boolean }
export interface ClosureRow { id: string; attempt: number; officer: Person; text: Closing; at: number; submitted: boolean; audit: AuditRow | null; override: { at: number; by: Person; justification: string } | null; response: { decision: "confirm" | "reject"; at: number; device: string } | null; device: string }
export interface EscalationRow { level: number; reason: string; cycle: number; from: string | null; to: string | null; at: number; notice: string; acknowledgedAt: number | null }
export interface Played {
  id: string; status: Status; owner: Person | null; level: number; reopenCount: number; priority: Plan["priority"]; filedAt: number; slaHours: number;
  slaStartedAt: number; pausedAt: number | null; pausedTotalSeconds: number; slaStoppedAt: number | null; closedAt: number | null; provenAt: number | null;
  events: EventRow[]; handoffs: HandoffRow[]; closures: ClosureRow[]; escalations: EscalationRow[]; cycles: CycleFacts[];
  /** The closure that carries the label. For an open case it is the one the officer has not sent yet. */
  labelled: ClosureRow; labelledJob: AuditJob;
}

const WINDOW = 7 * DAY;
const JUSTIFICATIONS = ["The photo and the visit note are in the paper file of this office.", "The work was checked by the junior engineer. The remark is short only because of the form.", "The citizen was told by phone that the matter is over at our end."];
const RAISED = { low: "normal", normal: "urgent", urgent: "urgent" } as const;
const deviceOf = (p: Person) => idFor(`device:${p.id}`).replaceAll("-", "");

export async function play(plan: Plan, reference: number, lookup: Lookup, missing: AuditJob[] = []): Promise<Played> {
  if (plan.edge === null) return run(plan, plan.filedAt, reference, lookup, missing);
  // An edge case is moved so that the open cycle has used exactly the wanted share at the reference time.
  const trial = await run(plan, plan.filedAt, Number.POSITIVE_INFINITY, lookup, []);
  const open = trial.cycles[plan.edge.cycle]!;
  const pauses = open.pauses.reduce((sum, p) => sum + ((p.to ?? p.from) - p.from), 0);
  const budget = budgetMs({ slaHours: trial.slaHours, reopenCount: plan.edge.cycle });
  const start = reference - pauses - Math.round(plan.edge.share * budget);
  return run(plan, plan.filedAt + (start - open.start), reference, lookup, missing);
}

async function run(plan: Plan, filedAt: number, reference: number, lookup: Lookup, missing: AuditJob[]): Promise<Played> {
  const department = DEPARTMENTS.find((d) => d.code === plan.dept)!;
  const supervisor = supervisorOf(plan.dept);
  const head = headOf(plan.dept);
  const refNo = `GW/2026/${plan.dept}/${String(plan.n + 1).padStart(6, "0")}`; // renumbered by filing time later
  const s: Played = {
    id: idFor(`case:${plan.n}`), status: "filed", owner: null, level: 0, reopenCount: 0, priority: plan.priority, filedAt, slaHours: SLA_HOURS[plan.priority],
    slaStartedAt: filedAt, pausedAt: null, pausedTotalSeconds: 0, slaStoppedAt: null, closedAt: null, provenAt: null,
    events: [], handoffs: [], closures: [], escalations: [], cycles: [], labelled: null as never, labelledJob: null as never,
  };
  let last = filedAt; // time of the newest entry on the timeline
  const log = (event_type: string, actor: Person | null, at: number, payload: Record<string, unknown> = {}) => {
    s.events.push({ event_type, actor_id: actor?.id ?? null, actor_role: actor?.role ?? "system", payload, at });
    last = Math.max(last, at);
  };
  const give = (to: Person, by: Person, reason: string, at: number) => {
    const first = s.owner === null;
    s.handoffs.push({ from: s.owner?.id ?? null, to: to.id, kind: first ? "assign" : "handoff", reason, at });
    log(first ? "assigned" : "handoff", by, at, { to: to.pseudonym, reason });
    s.owner = to;
    if (s.status === "filed") s.status = "assigned";
    if (s.status === "rejected_reopened") s.status = "in_progress";
  };
  /** What the sweep would have done by time `t`. */
  const escalate = (t: number) => {
    const clock = { slaHours: s.slaHours, reopenCount: s.reopenCount, slaStartedAt: s.slaStartedAt, pausedAt: s.pausedAt, pausedTotalSeconds: s.pausedTotalSeconds, slaStoppedAt: s.slaStoppedAt };
    for (const a of computeEscalations({ ...clock, status: s.status, escalationLevel: s.level }, t)) {
      const at = Math.min(t, Math.max(a.dueAt, last + 1));
      const holder = a.level >= 2 ? head : supervisor;
      s.escalations.push({ level: a.level, reason: a.reason, cycle: s.reopenCount, from: s.owner?.id ?? null, to: a.level === 3 ? null : holder.id, at, notice: escalationNotice(refNo, a.level, a.reason), acknowledgedAt: null });
      if (s.owner?.id !== holder.id) s.handoffs.push({ from: s.owner?.id ?? null, to: holder.id, kind: "escalation", reason: "Escalated automatically: time limit missed", at });
      log("escalated", null, at, { level: a.level, reason: a.reason, to: a.level === 3 ? LEVEL_NAMES[3] : holder.pseudonym });
      s.owner = holder;
      s.level = a.level;
      if (s.status === "filed") s.status = "assigned";
    }
  };
  const jobFor = async (closing: Closing, at: number, labelled: boolean): Promise<AuditJob> => {
    const input: AuditInput = {
      department: department.name, category: plan.category, title: plan.title, description: plan.description, zone: plan.zone, priority: s.priority,
      filedToClosureHours: (at - filedAt) / HOUR, slaHours: s.slaHours, handoffCount: s.handoffs.filter((h) => h.kind === "handoff").length, attempt: s.closures.length + 1,
      remark: closing.remark, evidenceType: closing.evidenceType, evidenceNote: closing.evidenceNote,
    };
    return { hash: await auditHash(input), input, labelled, plan };
  };
  const makeClosure = (text: Closing, officer: Person, at: number): ClosureRow => ({
    id: idFor(`closure:${plan.n}:${s.closures.length + 1}`), attempt: s.closures.length + 1, officer, text, at, submitted: true, audit: null, override: null, response: null, device: deviceOf(officer),
  });
  /** The labelled test closures stay as they were when the test set was frozen. */
  const dated = (closing: Closing, at: number): Closing => (plan.split === "test" && s.closures.length === 0 ? closing : redate(closing, filedAt, at));
  const submit = async (planned: Closing, at: number): Promise<ClosureRow> => {
    const closing = dated(planned, at);
    const job = await jobFor(closing, at, s.closures.length === 0);
    const row = makeClosure(closing, s.owner!, at);
    if (s.closures.length === 0) { s.labelled = row; s.labelledJob = job; }
    s.closures.push(row);
    log("closure_submitted", s.owner, at, { attempt: row.attempt });
    let audit = lookup(job);
    if (!audit) {
      missing.push(job); // go on with the likely answer, so that later closures are found in the same round
      audit = isFake(closing.quality) === false ? { verdict: "genuine", score: 80, reason_codes: ["SPECIFIC_ACTION"], rationale: "" } : { verdict: "suspect", score: 30, reason_codes: ["NO_EVIDENCE"], rationale: "" };
    }
    row.audit = { ...audit, rationale: explainFor(audit.rationale, closing), hash: job.hash, at: at + 5 * SECOND, precheck: false };
    log("audit_completed", null, row.audit.at, { verdict: audit.verdict, score: audit.score, reasonCodes: audit.reason_codes, source: "cache" });
    if (audit.verdict !== "genuine") { s.status = "closure_returned"; log("closure_returned", null, row.audit.at); }
    return row;
  };
  const sendToCitizen = (at: number) => { escalate(at); s.status = "awaiting_citizen_verification"; s.slaStoppedAt = s.closedAt = at; };

  log("filed", plan.citizen, filedAt);
  for (const [c, cycle] of plan.cycles.entries()) {
    const facts: CycleFacts = { start: s.slaStartedAt, pauses: [], stop: null, rejected: false, closedBySupervisor: false };
    s.cycles.push(facts);
    const budget = budgetMs({ slaHours: s.slaHours, reopenCount: s.reopenCount });
    const open = plan.edge?.cycle === c || c === plan.cycles.length - 1; // the last cycle never closes
    const work = open ? Number.POSITIVE_INFINITY : cycle.factor * budget;
    const span = Math.min(work, 2.5 * budget);

    // Everything the people do in this cycle, in time order.
    const steps: { at: number; act: (at: number) => void }[] = [];
    if (c === 0) steps.push({ at: s.slaStartedAt + Math.min(plan.assignMs, 0.3 * span), act: (at) => (plan.selfAssigned ? give(plan.officer, plan.officer, "Picked up from the department queue", at) : give(plan.officer, supervisor, "Assigned by the supervisor", at)) });
    else steps.push({ at: s.slaStartedAt + Math.min(cycle.reassignMs, 0.3 * span), act: (at) => give(cycle.officer, s.owner!, "Please visit again and fix it this time", at) });
    if (c === 0 && plan.handoff) steps.push({ at: s.slaStartedAt + (0.3 + 0.6 * plan.handoff.share) * Math.min(span, budget), act: (at) => { if (s.owner!.id !== plan.handoff!.to.id) give(plan.handoff!.to, s.owner!, plan.handoff!.reason, at); } });
    const pauseHere = plan.pause !== null && (plan.edge ? plan.edge.cycle === c : c === 0);
    if (pauseHere) {
      const from = Math.round(s.slaStartedAt + (0.35 + 0.6 * plan.pause!.share) * Math.min(span, budget));
      const to = from + Math.round(plan.pause!.ms / SECOND) * SECOND;
      steps.push({ at: from, act: (at) => { s.status = "pending_citizen_info"; s.pausedAt = at; facts.pauses.push({ from: at, to: null }); log("info_requested", s.owner, at, { question: plan.pause!.question }); } });
      steps.push({ at: to, act: (at) => { s.status = "in_progress"; s.pausedTotalSeconds += (at - s.pausedAt!) / SECOND; s.pausedAt = null; facts.pauses[0]!.to = at; log("info_received", plan.citizen, at, { text: plan.pause!.answer }); } });
    }
    for (const step of steps.sort((a, b) => a.at - b.at)) {
      if (step.at > reference) break;
      escalate(Math.round(step.at));
      step.act(Math.max(Math.round(step.at), last + 1));
    }

    const closeAt = Math.round(c === 0 && plan.closeAt !== null ? plan.closeAt : s.slaStartedAt + work + s.pausedTotalSeconds * SECOND);
    const firstJob = async (at: number) => { const text = dated(cycle.first, at); s.labelled = { ...makeClosure(text, s.owner ?? plan.officer, at), submitted: false }; s.labelledJob = await jobFor(text, at, true); if (!lookup(s.labelledJob)) missing.push(s.labelledJob); };
    if (!Number.isFinite(closeAt) || closeAt > reference || s.pausedAt !== null) {
      escalate(reference);
      if (c === 0) await firstJob(Number.isFinite(closeAt) ? closeAt : s.slaStartedAt + cycle.factor * budget);
      return finish(s, reference);
    }

    escalate(closeAt);
    const holder = c === 0 ? (plan.handoff?.to ?? plan.officer) : cycle.officer;
    if (s.owner!.role === "supervisor" && cycle.delegate) {
      const at = Math.round((last + closeAt) / 2);
      if (at > last && at < closeAt) give(holder, s.owner!, "Escalated case. Please finish it today", at);
    }
    const at = Math.max(closeAt, last + 1);
    let row = await submit(cycle.first, at);
    let sentAt = row.audit!.at;
    for (let tries = 0; row.audit!.verdict !== "genuine"; tries++) {
      const next = Math.round(row.audit!.at + cycle.returnMs / (tries + 1));
      if (next > reference) { escalate(reference); return finish(s, reference); }
      escalate(next);
      if (cycle.onReturn === "override" || tries > 0) {
        row.override = { at: Math.max(next, last), by: s.owner!, justification: JUSTIFICATIONS[plan.n % JUSTIFICATIONS.length]! };
        log("override", s.owner, row.override.at);
        s.escalations.push({ level: 1, reason: "audit_override", cycle: s.reopenCount, from: s.owner!.id, to: supervisor.id, at: row.override.at, notice: escalationNotice(refNo, 1, "audit_override"), acknowledgedAt: null });
        sentAt = row.override.at;
        break;
      }
      row = await submit(cycle.retry, Math.max(next, last + 1));
      sentAt = row.audit!.at;
    }
    sendToCitizen(sentAt);
    facts.stop = sentAt;
    facts.closedBySupervisor = row.officer.role === "supervisor";

    const { decision, respondMs } = row.text;
    const answerAt = Math.round(plan.respondAt !== null && c === 0 ? plan.respondAt : sentAt + respondMs);
    if (decision === "silent" || answerAt > reference) {
      if (sentAt + WINDOW < reference && decision === "silent") { s.status = "closed_unverified"; log("auto_expired", null, sentAt + WINDOW); }
      return finish(s, reference);
    }
    row.response = { decision, at: answerAt, device: plan.sameDevice ? row.device : deviceOf(plan.citizen) };
    if (decision === "confirm") {
      s.status = "resolved_confirmed"; s.provenAt = answerAt;
      log("verified_confirm", plan.citizen, answerAt);
      return finish(s, reference);
    }
    log("verified_reject", plan.citizen, answerAt, { reasonCode: row.text.reasonCode });
    facts.rejected = true;
    const level = rejectionLevel(s.reopenCount, s.level, row.officer.role === "supervisor");
    const to = level >= 2 ? head : supervisor;
    s.reopenCount++;
    s.escalations.push({ level, reason: "citizen_rejection", cycle: s.reopenCount, from: s.owner!.id, to: level === 3 ? null : to.id, at: answerAt, notice: escalationNotice(refNo, level, "citizen_rejection"), acknowledgedAt: null });
    s.handoffs.push({ from: s.owner!.id, to: to.id, kind: "reopen", reason: "Reopened after the citizen rejected the closure", at: answerAt });
    log("escalated", null, answerAt, { level, reason: "citizen_rejection", to: level === 3 ? LEVEL_NAMES[3] : to.pseudonym });
    Object.assign(s, { status: "rejected_reopened", owner: to, level, priority: RAISED[s.priority], slaStartedAt: answerAt, pausedTotalSeconds: 0, pausedAt: null, slaStoppedAt: null });
  }
  throw new Error("the last cycle always returns");
}

/** Supervisors acknowledge most escalations within some hours. Recent ones are still waiting. */
function finish(s: Played, reference: number): Played {
  const ended = s.status === "resolved_confirmed" || s.status === "closed_unverified";
  s.escalations.forEach((e, i) => {
    const at = e.at + (3 + ((i * 5 + s.closures.length) % 9)) * HOUR;
    if (at < reference && (ended || at < reference - 2 * DAY)) e.acknowledgedAt = at;
  });
  return s;
}

export const remarkKeyOf = (r: ClosureRow): string => remarkKey(r.text.remark);
