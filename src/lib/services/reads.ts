import { type Ms, toMs, toMsOrNull } from "../clock";
import type { Tx } from "../db/types";
import type { Responsible } from "../directory/offices";
import { type Corporation, wardLabel } from "../directory/wards";
import { scrubPII } from "../scrub";
import { type SlaState, slaState } from "../sla";
import type { Status } from "../state-machine";
import { type CaseRow, slaOf } from "./case-row";
import { resolveOffice } from "./directory";
import { VERIFY_WINDOW } from "./verify";

const PAGE = 20;

export interface CaseListItem {
  id: string; refNo: string; title: string; department: string; deptCode: string; status: Status; priority: string; level: number;
  owner: string | null; sla: SlaState; answerBy: Ms | null; lastEvent: string; lastEventAt: Ms; zone: string;
}
export interface Page<T> { items: T[]; nextCursor: string | null }

type ListRow = CaseRow & { department: string; code: string; owner: string | null; last_event: string | null; last_at: Date | null };

const LIST_SQL = `select c.*, d.name as department, d.code, e.event_type as last_event, e.created_at as last_at,
    (select v.owner_pseudonym from v_public_complaints v where v.ref_no = c.ref_no) as owner
  from complaints c join departments d on d.id = c.department_id
  left join lateral (select event_type, created_at from complaint_events where complaint_id = c.id order by created_at desc, id desc limit 1) e on true`;

const toItem = (r: ListRow, now: Ms): CaseListItem => ({
  id: r.id, refNo: r.ref_no, title: r.title, department: r.department, deptCode: r.code, status: r.status, priority: r.priority, level: r.escalation_level,
  owner: r.owner, sla: slaState(slaOf(r), now), answerBy: r.status === "awaiting_citizen_verification" && r.sla_stopped_at ? toMs(r.sla_stopped_at) + VERIFY_WINDOW : null, lastEvent: r.last_event ?? "filed", lastEventAt: toMs(r.last_at ?? r.filed_at), zone: r.zone,
});

const paged = <T,>(rows: T[], offset: number): Page<T> => ({ items: rows.slice(0, PAGE), nextCursor: rows.length > PAGE ? String(offset + PAGE) : null });
export const parseCursor = (cursor: string | null | undefined): number => {
  const n = Number(cursor ?? 0);
  return Number.isInteger(n) && n >= 0 && n < 100_000 ? n : 0;
};

/** Cases that stand still until the citizen does something. They come first in the citizen's list. */
export const NEEDS_CITIZEN: readonly Status[] = ["awaiting_citizen_verification", "pending_citizen_info"];

/** Run with asUser: Row Level Security limits the rows to the citizen's own complaints. */
export async function listMine(tx: Tx, now: Ms, q: { status?: string | null; cursor?: string | null }): Promise<Page<CaseListItem>> {
  const offset = parseCursor(q.cursor);
  const rows = await tx.query<ListRow>(`${LIST_SQL} where c.citizen_id = (select auth.uid()) and ($1::text is null or c.status::text = $1)
    order by (c.status::text = any($3::text[])) desc, c.filed_at desc, c.id limit ${PAGE + 1} offset $2`, [q.status ?? null, offset, NEEDS_CITIZEN]);
  return paged(rows.map((r) => toItem(r, now)), offset);
}

export type QueueTab = "mine" | "unassigned" | "escalations" | "department";
const TAB_FILTER: Record<QueueTab, string> = {
  mine: "c.owner_id = (select auth.uid()) and c.status not in ('resolved_confirmed','closed_unverified')",
  unassigned: "c.owner_id is null",
  escalations: "exists (select 1 from escalations x where x.complaint_id = c.id and x.acknowledged_at is null and (x.to_owner = (select auth.uid()) or x.level >= 2)) and c.status not in ('resolved_confirmed','closed_unverified')",
  department: "c.status not in ('resolved_confirmed','closed_unverified')",
};

/** Run with asUser: a member of staff only ever sees their own department. Most SLA used first. */
export async function listQueue(tx: Tx, now: Ms, tab: QueueTab, cursor?: string | null): Promise<Page<CaseListItem>> {
  const offset = parseCursor(cursor);
  const rows = await tx.query<ListRow>(
    `${LIST_SQL} where ${TAB_FILTER[tab]}
     order by (c.sla_stopped_at is not null), (extract(epoch from coalesce(c.paused_at, $1::timestamptz) - c.sla_started_at) - c.paused_total_seconds)
       / (c.sla_hours * case when c.reopen_count > 0 then 0.5 else 1 end) desc, c.id limit ${PAGE + 1} offset $2`, [new Date(now), offset],
  );
  return paged(rows.map((r) => toItem(r, now)), offset);
}

export interface TimelineEvent { id: string; type: string; role: string; actor: string | null; at: Ms; payload: Record<string, unknown> }
export interface CustodyEntry { holder: string; kind: string; from: Ms; until: Ms | null; hours: number; reason?: string }
export interface ClosureEntry {
  id: string; attempt: number; remark: string; evidenceType: string; evidenceNote: string | null; at: Ms; officer: string | null; overridden: boolean;
  audit: { verdict: string; score: number | null; reasonCodes: string[]; rationale: string; fromCache: boolean; model: string | null } | null;
  decision: "confirm" | "reject" | null; reasonCode: string | null; comment: string | null;
}
export interface EscalationEntry { level: number; reason: string; at: Ms; notice: string | null; acknowledged: boolean }
export interface CaseDetail {
  id: string; refNo: string; title: string; description: string; department: string; departmentId: string; category: string; zone: string; priority: string; status: Status; level: number;
  owner: string | null; ownerId: string | null; filedAt: Ms; closedAt: Ms | null; provenAt: Ms | null; windowStart: Ms | null; reopenCount: number; sla: SlaState; now: Ms;
  ward: string | null; locality: string | null; channel: "web" | "phone"; meToo: number; office: Responsible;
  events: TimelineEvent[]; custody: CustodyEntry[]; closures: ClosureEntry[]; escalations: EscalationEntry[];
}

/** Run with asUser. Returns null when the case does not exist or the reader may not see it. */
export async function getCase(tx: Tx, now: Ms, id: string): Promise<CaseDetail | null> {
  const [row] = await tx.query<ListRow & { category: string; ward: string | null; corporation: Corporation | null }>(
    `${LIST_SQL.replace("select c.*,", "select c.*, k.name as category, w.name as ward, w.corporation,")} join categories k on k.id = c.category_id left join wards w on w.code = c.ward_code where c.id = $1`, [id],
  );
  if (!row) return null;
  const events = await tx.query<{ id: number; event_type: string; actor_role: string; payload: Record<string, unknown>; created_at: Date; actor: string | null }>(
    `select e.id, e.event_type, e.actor_role, e.payload, e.created_at, t.actor_pseudonym as actor
     from complaint_events e left join v_public_timeline t on t.seq = e.id and t.ref_no = $2 where e.complaint_id = $1 order by e.created_at, e.id`, [id, row.ref_no],
  );
  const custody = await tx.query<{ holder: string; kind: string; held_from: Date; held_until: Date | null; hours_held: number; reason: string | null }>(
    `select v.holder, v.kind, v.held_from, v.held_until, v.hours_held, h.reason from v_public_custody v
     left join handoffs h on h.complaint_id = $1 and h.created_at = v.held_from and h.kind = v.kind where v.ref_no = $2 order by v.held_from`, [id, row.ref_no],
  );
  const closures = await tx.query<{
    id: string; attempt: number; remark: string; evidence_type: string; evidence_note: string | null; submitted_at: Date; officer: string | null; overridden: boolean; verdict: string | null; score: number | null;
    reason_codes: string[] | null; rationale: string | null; from_cache: boolean | null; model: string | null; decision: "confirm" | "reject" | null; reason_code: string | null; comment: string | null;
  }>(
    `select c.id, c.attempt, c.remark, c.evidence_type, c.evidence_note, c.submitted_at, a.verdict, a.score, a.reason_codes, a.rationale, a.from_cache, a.model,
       v.decision, v.reason_code, v.comment, exists (select 1 from audit_overrides o where o.closure_id = c.id) as overridden,
       (select t.actor_pseudonym from v_public_timeline t where t.ref_no = $2 and t.event_type = 'closure_submitted' and t.created_at = c.submitted_at limit 1) as officer
     from closures c left join closure_audits a on a.closure_id = c.id left join citizen_verifications v on v.closure_id = c.id
     where c.complaint_id = $1 order by c.attempt desc`, [id, row.ref_no],
  );
  const escalations = await tx.query<{ level: number; reason: string; triggered_at: Date; notice: string | null; acknowledged_at: Date | null }>(
    "select level, reason, triggered_at, notice, acknowledged_at from escalations where complaint_id = $1 order by triggered_at, level", [id],
  );
  return {
    id: row.id, refNo: row.ref_no, title: row.title, description: row.description, department: row.department, departmentId: row.department_id, category: row.category, zone: row.zone,
    priority: row.priority, status: row.status, level: row.escalation_level, owner: row.owner, ownerId: row.owner_id, filedAt: toMs(row.filed_at), closedAt: toMsOrNull(row.closed_at),
    provenAt: toMsOrNull(row.proven_at), windowStart: toMsOrNull(row.sla_stopped_at), reopenCount: row.reopen_count, sla: slaState(slaOf(row), now), now,
    ward: row.ward && row.corporation ? wardLabel({ name: row.ward, corporation: row.corporation }) : null, locality: row.locality_text, channel: row.channel, meToo: row.me_too_count,
    office: await resolveOffice(tx, { deptCode: row.code, category: row.category, wardCode: row.ward_code, corporation: row.corporation, level: row.escalation_level }),
    events: events.map((e) => ({ id: String(e.id), type: e.event_type, role: e.actor_role, actor: e.actor, at: toMs(e.created_at), payload: e.payload })),
    custody: custody.map((h) => ({ holder: h.holder, kind: h.kind, from: toMs(h.held_from), until: toMsOrNull(h.held_until), hours: Number(h.hours_held), ...(h.reason ? { reason: h.reason } : {}) })),
    closures: closures.map((c) => ({
      id: c.id, attempt: c.attempt, remark: scrubPII(c.remark), evidenceType: c.evidence_type, evidenceNote: c.evidence_note ? scrubPII(c.evidence_note) : null, at: toMs(c.submitted_at), officer: c.officer, overridden: c.overridden,
      audit: c.verdict ? { verdict: c.verdict, score: c.score, reasonCodes: c.reason_codes ?? [], rationale: c.rationale ?? "", fromCache: c.from_cache ?? false, model: c.model } : null,
      decision: c.decision, reasonCode: c.reason_code, comment: c.comment,
    })),
    escalations: escalations.map((e) => ({ level: e.level, reason: e.reason, at: toMs(e.triggered_at), notice: e.notice, acknowledged: e.acknowledged_at !== null })),
  };
}

export interface Option { id: string; name: string }
export interface DepartmentOption extends Option { code: string; categories: Option[] }

export async function listDepartments(tx: Tx): Promise<DepartmentOption[]> {
  return tx.query<DepartmentOption>(
    `select d.id, d.name, d.code, (select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name) from categories c where c.department_id = d.id) as categories
     from departments d order by d.name`,
  );
}

/** Run with asUser. */
export const listColleagues = (tx: Tx): Promise<{ id: string; pseudonym: string; role: string }[]> =>
  tx.query("select id, pseudonym, role from profiles where role in ('officer','supervisor') and department_id = jwt_dept() order by role, pseudonym");
