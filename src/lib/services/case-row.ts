import { type Ms, toMs, toMsOrNull } from "../clock";
import type { Tx } from "../db/types";
import type { EscalationInput } from "../escalation";
import type { Role, Status } from "../state-machine";

export interface SessionUser {
  id: string;
  role: Role;
  departmentId: string | null;
}

export interface CaseRow {
  id: string;
  ref_no: string;
  citizen_id: string;
  department_id: string;
  category_id: string;
  title: string;
  description: string;
  zone: string;
  priority: "low" | "normal" | "urgent";
  status: Status;
  owner_id: string | null;
  escalation_level: number;
  filed_at: Date;
  sla_hours: number;
  sla_started_at: Date;
  paused_at: Date | null;
  paused_total_seconds: number;
  sla_stopped_at: Date | null;
  reopen_count: number;
  closed_at: Date | null;
  proven_at: Date | null;
  ward_code: string | null;
  locality_text: string | null;
  channel: "web" | "phone";
  me_too_count: number;
}

export type SlaColumns = Pick<CaseRow, "sla_hours" | "reopen_count" | "sla_started_at" | "paused_at" | "paused_total_seconds" | "sla_stopped_at">;

export const slaOf = (c: SlaColumns) => ({
  slaHours: c.sla_hours,
  reopenCount: c.reopen_count,
  slaStartedAt: toMs(c.sla_started_at),
  pausedAt: toMsOrNull(c.paused_at),
  pausedTotalSeconds: Number(c.paused_total_seconds),
  slaStoppedAt: toMsOrNull(c.sla_stopped_at),
});

export const escalationInputOf = (c: CaseRow): EscalationInput => ({ ...slaOf(c), status: c.status, escalationLevel: c.escalation_level });

/** Locks the case so two people cannot act on it at once. */
export async function lockCase(tx: Tx, id: string): Promise<CaseRow | null> {
  const [row] = await tx.query<CaseRow>("select * from complaints where id = $1 for update", [id]);
  return row ?? null;
}

export type EventType =
  | "filed" | "assigned" | "handoff" | "info_requested" | "info_received" | "closure_submitted" | "audit_completed"
  | "closure_returned" | "override" | "verified_confirm" | "verified_reject" | "escalated" | "auto_expired" | "flagged" | "me_too";

export async function logEvent(tx: Tx, e: { caseId: string; type: EventType; actor: SessionUser | null; at: Ms; payload?: Record<string, unknown> }): Promise<void> {
  await tx.query("insert into complaint_events (complaint_id, event_type, actor_id, actor_role, payload, created_at) values ($1, $2, $3, $4, $5::jsonb, $6::timestamptz)", [
    e.caseId, e.type, e.actor?.id ?? null, e.actor?.role ?? "system", JSON.stringify(e.payload ?? {}), new Date(e.at),
  ]);
}

export async function logHandoff(tx: Tx, h: { caseId: string; from: string | null; to: string; kind: "assign" | "handoff" | "reopen" | "escalation"; reason: string; at: Ms }): Promise<void> {
  await tx.query("insert into handoffs (complaint_id, from_officer, to_officer, kind, reason, created_at) values ($1, $2, $3, $4, $5, $6::timestamptz)", [
    h.caseId, h.from, h.to, h.kind, h.reason, new Date(h.at),
  ]);
}

export interface StaffRow { id: string; role: Role; pseudonym: string; is_head: boolean; department_id: string }

export async function staffMember(tx: Tx, id: string): Promise<StaffRow | null> {
  const [row] = await tx.query<StaffRow>("select id, role, pseudonym, is_head, department_id from profiles where id = $1 and role in ('officer','supervisor')", [id]);
  return row ?? null;
}

/** L1 goes to a supervisor, L2 and L3 to the department head. (The nodal officer has no account.) */
export async function ownerForLevel(tx: Tx, departmentId: string, level: number): Promise<StaffRow> {
  const [row] = await tx.query<StaffRow>(
    "select id, role, pseudonym, is_head, department_id from profiles where department_id = $1 and role = 'supervisor' and is_head = $2 order by pseudonym limit 1",
    [departmentId, level >= 2],
  );
  if (!row) throw new Error(`department ${departmentId} has no owner for level ${level}`);
  return row;
}
