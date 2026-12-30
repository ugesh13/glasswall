import { conflict } from "../api/errors";
import { type AuditInput, auditHash, auditPayload } from "../auditor/input";
import { DUPLICATE_LOOKBACK, precheck } from "../auditor/prechecks";
import { PROMPT_VERSION } from "../auditor/prompt";
import type { ModelAnswer } from "../auditor/run";
import type { AuditResult } from "../auditor/schema";
import { HOUR, type Ms, now as clockNow, toMs } from "../clock";
import type { Db, Tx } from "../db/types";
import { escalationNotice } from "../escalation";
import { advance, type Status } from "../state-machine";
import { explainFor } from "../remark-dates";
import { remarkKey, similarity } from "../text";
import type { SubmitClosureInput } from "../validation/schemas";
import { giveBackAudit, REFUSED, takeAudit } from "./audit-budget";
import { type CaseRow, lockCase, logEvent, ownerForLevel, type SessionUser } from "./case-row";
import { lockForStaff } from "./complaints";
import { escalateBreaches } from "./sweep";

export const NEAR_DUPLICATE = 0.85;

export interface AuditorDeps {
  /** Null when no AI provider is available. "spent": the provider says that its free amount for today is used up. */
  ask: ((payload: unknown) => Promise<ModelAnswer | "spent" | null>) | null;
  /** The active model. Its saved answers are preferred. */
  model: string;
  useCache: boolean;
  /** Live audits a day for the whole site. How it is shared: services/audit-budget.ts. */
  dailyCap: number;
  /** Salted hash of the network the request came from. */
  network: string;
}

export type AuditSource = "precheck" | "cache" | "model" | "none";
export interface AuditView {
  verdict: AuditResult["verdict"] | "unavailable";
  score: number | null;
  reasonCodes: string[];
  rationale: string;
  fromCache: boolean;
  source: AuditSource;
}
export interface ClosureOutcome { status: Status; audit: AuditView }

interface Pending { closureId: string; input: AuditInput; hash: string; found: { audit: AuditResult; source: "precheck" | "cache"; model: string | null } | null }

/** The closure is stored first and audited second, so a slow or failed audit can never lose it or
 *  approve it. The model is called outside any database transaction. */
export async function submitClosure(db: Db, user: SessionUser, caseId: string, input: SubmitClosureInput, deviceHash: string | null, deps: AuditorDeps): Promise<ClosureOutcome> {
  const pending = await db.asApp((tx) => recordClosure(tx, user, caseId, input, deviceHash, deps));
  if (pending.found) {
    const { audit, source, model } = pending.found;
    return db.asApp((tx) => finishAudit(tx, caseId, pending, { audit, source, model, provider: null, answer: null }));
  }
  const { answer, why } = await askWithinBudget(db, user, pending.input, deviceHash, deps);
  return db.asApp((tx) => finishAudit(tx, caseId, pending, { audit: answer?.value ?? null, source: answer ? "model" : "none", model: answer?.model ?? null, provider: answer?.provider ?? null, answer, why }));
}

/** Null is never a yes: without an answer the closure stays as it is, and `why` tells the officer the reason. */
async function askWithinBudget(db: Db, user: SessionUser, input: AuditInput, deviceHash: string | null, deps: AuditorDeps): Promise<{ answer: ModelAnswer | null; why?: string }> {
  if (!deps.ask) return { answer: null };
  const turn = await db.asApp((tx) => takeAudit(tx, { network: deps.network, browser: deviceHash ?? user.id }, deps.dailyCap));
  if ("refused" in turn) return { answer: null, why: REFUSED[turn.refused] };
  const answer = await deps.ask(auditPayload(input)).catch(() => null);
  if (answer && answer !== "spent") return { answer };
  // The budget limits answers. A failed call gave none, so it must not use up the day.
  await db.asApp((tx) => giveBackAudit(tx, turn.taken));
  return { answer: null, ...(answer === "spent" && { why: REFUSED.day }) };
}

async function recordClosure(tx: Tx, user: SessionUser, caseId: string, input: SubmitClosureInput, deviceHash: string | null, deps: AuditorDeps): Promise<Pending> {
  const row = await lockForStaff(tx, user, caseId, "submit_closure");
  const path: Status[] = row.status === "in_progress" ? ["closure_submitted"] : ["in_progress", "closure_submitted"];
  const status = advance(row.status, path, "staff");
  const now = await clockNow(tx);
  const recent = await tx.query<{ remark: string; remark_key: string }>(
    "select remark, remark_key from closures where complaint_id <> $1 order by submitted_at desc limit $2", [caseId, DUPLICATE_LOOKBACK],
  );
  const [facts] = await tx.query<{ department: string; category: string; handoffs: number; attempts: number }>(
    `select d.name as department, c.name as category,
       (select count(*)::int from handoffs where complaint_id = $1 and kind = 'handoff') as handoffs,
       (select count(*)::int from closures where complaint_id = $1) as attempts
     from categories c join departments d on d.id = c.department_id where c.id = $2`, [caseId, row.category_id],
  );
  if (!facts) throw new Error("category not found");
  // The form hides the note when there is no evidence, so a leftover one must not be stored or audited.
  const note = input.evidenceType !== "none" && input.evidenceNote ? input.evidenceNote : null;
  const key = remarkKey(input.remark);
  const known = [...new Set(recent.map((r) => r.remark_key))].find((k) => k === key || similarity(k, key) >= NEAR_DUPLICATE);
  const [closure] = await tx.query<{ id: string }>(
    `insert into closures (complaint_id, officer_id, remark, evidence_type, evidence_note, attempt, remark_key, device_hash, submitted_at)
     values ($1, $2, $3, $4::evidence_type, $5, $6, $7, $8, $9::timestamptz) returning id`,
    [caseId, user.id, input.remark, input.evidenceType, note, facts.attempts + 1, known ?? key, deviceHash, new Date(now)],
  );
  if (!closure) throw new Error("closure insert returned no row");
  await tx.query("update complaints set status = $2::complaint_status where id = $1", [caseId, status]);
  await logEvent(tx, { caseId, type: "closure_submitted", actor: user, at: now, payload: { attempt: facts.attempts + 1 } });

  const audit: AuditInput = {
    department: facts.department, category: facts.category, title: row.title, description: row.description, zone: row.zone, priority: row.priority,
    filedToClosureHours: (now - toMs(row.filed_at)) / HOUR, slaHours: row.sla_hours, handoffCount: facts.handoffs, attempt: facts.attempts + 1,
    remark: input.remark, evidenceType: input.evidenceType, evidenceNote: note,
  };
  const hash = await auditHash(audit);
  const early = precheck(input.remark, recent.map((r) => r.remark));
  if (early) return { closureId: closure.id, input: audit, hash, found: { audit: early, source: "precheck", model: null } };
  if (deps.useCache) {
    // The active model's own answer first. The answers prepared for the demo (docs/DECISIONS.md) only fill a gap.
    const [hit] = await tx.query<AuditResult & { model: string }>(
      `select verdict, score, reason_codes, rationale, model from audit_cache where input_hash = $1 and prompt_version = $2 and (model = $3 or transport = 'claude-code-cli')
       order by (model = $3) desc limit 1`, [hash, PROMPT_VERSION, deps.model],
    );
    if (hit) return { closureId: closure.id, input: audit, hash, found: { audit: { ...hit, rationale: explainFor(hit.rationale, { remark: input.remark, evidenceNote: note }) }, source: "cache", model: hit.model } };
  }
  return { closureId: closure.id, input: audit, hash, found: null };
}

const UNAVAILABLE = "The audit service gave no usable answer. The closure is kept as submitted. It was not approved.";

async function finishAudit(
  tx: Tx, caseId: string, pending: Pending,
  result: { audit: AuditResult | null; source: AuditSource; model: string | null; provider: string | null; answer: ModelAnswer | null; why?: string | undefined },
): Promise<ClosureOutcome> {
  const row = await lockCase(tx, caseId);
  const [latest] = await tx.query<{ id: string }>("select id from closures where complaint_id = $1 order by attempt desc limit 1", [caseId]);
  if (!row || row.status !== "closure_submitted" || latest?.id !== pending.closureId) throw conflict("The case changed while the closure was being audited.");
  const { audit, source, model, provider, answer } = result;
  const now = await clockNow(tx);
  const verdict = audit?.verdict ?? "unavailable";
  const rationale = audit?.rationale ?? result.why ?? UNAVAILABLE;
  await tx.query(
    `insert into closure_audits (closure_id, verdict, score, reason_codes, rationale, model, prompt_version, input_hash, from_cache, latency_ms, input_tokens, output_tokens, raw_json, created_at, provider)
     values ($1, $2::audit_verdict, $3, $4::text[], $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14::timestamptz, $15)`,
    [pending.closureId, verdict, audit?.score ?? null, audit?.reason_codes ?? [], rationale, model, source === "precheck" ? null : PROMPT_VERSION, pending.hash,
      source === "cache", answer?.latencyMs ?? null, answer?.inputTokens ?? null, answer?.outputTokens ?? null, audit ? JSON.stringify(audit) : null, new Date(now), provider],
  );
  if (audit && source === "model") {
    await tx.query(
      `insert into audit_cache (input_hash, prompt_version, model, transport, verdict, score, reason_codes, rationale)
       values ($1, $2, $3, $8, $4::audit_verdict, $5, $6::text[], $7) on conflict (input_hash, prompt_version, model) do nothing`,
      [pending.hash, PROMPT_VERSION, model, audit.verdict, audit.score, audit.reason_codes, audit.rationale, provider === "anthropic" ? "messages-api" : provider],
    );
  }
  await logEvent(tx, { caseId, type: "audit_completed", actor: null, at: now, payload: { verdict, score: audit?.score ?? null, reasonCodes: audit?.reason_codes ?? [], source } });

  let status: Status = row.status;
  if (audit?.verdict === "genuine") status = await sendToCitizen(tx, row, "system", now);
  else if (audit) {
    status = advance(row.status, ["closure_returned"], "system");
    await tx.query("update complaints set status = $2::complaint_status where id = $1", [caseId, status]);
    await logEvent(tx, { caseId, type: "closure_returned", actor: null, at: now });
  }
  return { status, audit: { verdict, score: audit?.score ?? null, reasonCodes: audit?.reason_codes ?? [], rationale, fromCache: source === "cache", source } };
}

/** The SLA stops and the 7-day window starts. "closed" only means the department says it is done. */
async function sendToCitizen(tx: Tx, row: CaseRow, by: "system" | "staff", now: Ms): Promise<Status> {
  const status = advance(row.status, ["awaiting_citizen_verification"], by);
  await escalateBreaches(tx, now, row.id);
  await tx.query("update complaints set status = $2::complaint_status, sla_stopped_at = $3::timestamptz, closed_at = $3::timestamptz where id = $1", [row.id, status, new Date(now)]);
  return status;
}

export async function overrideAudit(tx: Tx, user: SessionUser, caseId: string, justification: string): Promise<{ status: Status }> {
  const row = await lockForStaff(tx, user, caseId, "override");
  const now = await clockNow(tx);
  await tx.query(
    "insert into audit_overrides (closure_id, officer_id, justification, created_at) select id, $2, $3, $4::timestamptz from closures where complaint_id = $1 order by attempt desc limit 1",
    [caseId, user.id, justification, new Date(now)],
  );
  await logEvent(tx, { caseId, type: "override", actor: user, at: now });
  const status = await sendToCitizen(tx, row, "staff", now);
  // A notice only: the supervisor is told, but the holder and the ladder level do not change.
  const supervisor = await ownerForLevel(tx, row.department_id, 1);
  await tx.query(
    `insert into escalations (complaint_id, level, reason, cycle, from_owner, to_owner, triggered_at, notice)
     values ($1, 1, 'audit_override', $2, $3, $4, $5::timestamptz, $6) on conflict do nothing`,
    [caseId, row.reopen_count, user.id, supervisor.id, new Date(now), escalationNotice(row.ref_no, 1, "audit_override")],
  );
  return { status };
}
