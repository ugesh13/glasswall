/** The finished dataset as database rows. Column names are the ones in supabase/migrations. */
import { PROMPT_VERSION } from "../../src/lib/auditor/prompt";
import { detectBurstRejection, detectDuplicateFlood, detectSelfConfirm, detectTemplateText, type IntegrityFlag } from "../../src/lib/integrity";
import { remarkKey } from "../../src/lib/text";
import { AUDIT_MODEL } from "./audit-store";
import type { Row } from "./dataset";
import { expectedEscalation } from "./oracle";
import { REFERENCE_AT } from "./plan";
import { categoryId, departmentId, idFor } from "./reference";
import { isFake } from "./texts";

export type DbRow = Record<string, unknown>;
const iso = (t: number | null) => (t === null ? null : new Date(t).toISOString());

export const SEED_TABLES = ["complaints", "handoffs", "closures", "closure_audits", "audit_overrides", "citizen_verifications", "escalations", "complaint_events", "synthetic_truth", "integrity_flags"] as const;
export type SeedTable = (typeof SEED_TABLES)[number];

/** Runs the same detectors as the live site, over the whole 90 days instead of the last few. */
export function integrityFlags(rows: readonly Row[]): IntegrityFlag[] {
  const filed = rows.map(({ plan, played }) => ({ id: played.id, citizenId: plan.citizen.id, departmentId: departmentId(plan.dept), text: `${plan.title} ${plan.description}`, filedAt: played.filedAt }));
  const answers = rows.flatMap(({ plan, played }) => played.closures.flatMap((c) => (c.response ? [{ complaintId: played.id, citizenId: plan.citizen.id, c, response: c.response }] : [])));
  return [
    ...detectDuplicateFlood(filed),
    ...detectTemplateText(filed),
    ...detectBurstRejection(answers.filter((a) => a.response.decision === "reject").map((a) => ({ complaintId: a.complaintId, citizenId: a.citizenId, at: a.response.at }))),
    ...detectSelfConfirm(answers.filter((a) => a.response.decision === "confirm").map((a) => ({ complaintId: a.complaintId, confirmDevice: a.response.device, closureDevice: a.c.device, closedAt: a.c.at, confirmedAt: a.response.at }))),
  ];
}

export const truthOf = ({ plan, played }: Row): DbRow => ({
  complaint_id: played.id, split: plan.split, truly_resolved: played.labelled.text.resolved, closure_quality: plan.quality, closure_is_fake: isFake(plan.quality),
  expected_escalation_level: expectedEscalation(played.slaHours, played.cycles, REFERENCE_AT).level, is_manipulation: plan.manipulation !== null, manipulation_kind: plan.manipulation,
});

export function databaseRows(rows: readonly Row[]): Record<SeedTable, DbRow[]> {
  const out = Object.fromEntries(SEED_TABLES.map((t) => [t, [] as DbRow[]])) as Record<SeedTable, DbRow[]>;
  for (const row of rows) {
    const { plan, played: p, refNo } = row;
    const complaint_id = p.id;
    const last = p.events.at(-1)!.at;
    out.complaints.push({
      id: p.id, ref_no: refNo, citizen_id: plan.citizen.id, department_id: departmentId(plan.dept), category_id: categoryId(plan.dept, plan.category), title: plan.title, description: plan.description,
      zone: plan.zone, priority: p.priority, status: p.status, owner_id: p.owner?.id ?? null, escalation_level: p.level, filed_at: iso(p.filedAt), sla_hours: p.slaHours, sla_started_at: iso(p.slaStartedAt),
      paused_at: iso(p.pausedAt), paused_total_seconds: Math.round(p.pausedTotalSeconds), sla_stopped_at: iso(p.slaStoppedAt), reopen_count: p.reopenCount, closed_at: iso(p.closedAt), proven_at: iso(p.provenAt),
      is_synthetic: true, source: "generator", updated_at: iso(last),
    });
    [...p.events].sort((a, b) => a.at - b.at).forEach((e, step) => out.complaint_events.push({ complaint_id, event_type: e.event_type, actor_id: e.actor_id, actor_role: e.actor_role, payload: e.payload, created_at: iso(e.at), step }));
    p.handoffs.forEach((h, i) => out.handoffs.push({ id: idFor(`handoff:${plan.n}:${i}`), complaint_id, from_officer: h.from, to_officer: h.to, kind: h.kind, reason: h.reason, created_at: iso(h.at) }));
    p.escalations.forEach((e, i) => out.escalations.push({ id: idFor(`escalation:${plan.n}:${i}`), complaint_id, level: e.level, reason: e.reason, cycle: e.cycle, from_owner: e.from, to_owner: e.to, triggered_at: iso(e.at), acknowledged_at: iso(e.acknowledgedAt), notice: e.notice }));
    for (const c of p.closures) {
      out.closures.push({ id: c.id, complaint_id, officer_id: c.officer.id, remark: c.text.remark, evidence_type: c.text.evidenceType, evidence_note: c.text.evidenceNote, attempt: c.attempt, remark_key: remarkKey(c.text.remark), device_hash: c.device, submitted_at: iso(c.at) });
      if (c.audit) {
        const { hash, at, precheck, ...audit } = c.audit;
        out.closure_audits.push({ id: idFor(`audit:${c.id}`), closure_id: c.id, ...audit, model: precheck ? null : AUDIT_MODEL, prompt_version: precheck ? null : PROMPT_VERSION, input_hash: hash, from_cache: !precheck, latency_ms: null, input_tokens: null, output_tokens: null, raw_json: audit, created_at: iso(at) });
      }
      if (c.override) out.audit_overrides.push({ id: idFor(`override:${c.id}`), closure_id: c.id, officer_id: c.override.by.id, justification: c.override.justification, created_at: iso(c.override.at) });
      if (c.response) out.citizen_verifications.push({ id: idFor(`answer:${c.id}`), complaint_id, closure_id: c.id, citizen_id: plan.citizen.id, decision: c.response.decision, reason_code: c.response.decision === "reject" ? c.text.reasonCode : null, comment: c.response.decision === "reject" ? c.text.comment : null, device_hash: c.response.device, created_at: iso(c.response.at) });
    }
    out.synthetic_truth.push(truthOf(row));
  }
  out.integrity_flags = integrityFlags(rows).map((f, i) => ({ id: idFor(`flag:${i}`), kind: f.kind, subject_type: f.subjectType, subject_id: f.subjectId, score: f.score, details: { complaintIds: f.complaintIds }, status: "open", created_at: iso(f.at) }));
  return out;
}
