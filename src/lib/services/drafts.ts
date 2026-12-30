import { conflict, notFound } from "../api/errors";
import { HOUR, type Ms, now as clockNow, toMs, toMsOrNull } from "../clock";
import type { Db, Tx } from "../db/types";
import { escalationEmail, withAddress } from "../directory/email";
import { pickOffice } from "../directory/offices";
import { type Corporation, wardLabel } from "../directory/wards";
import type { EscalationLevel, EscalationReason } from "../escalation";
import type { Delivery } from "../mail";
import type { SessionUser } from "./case-row";
import { listOffices } from "./directory";

export interface NewEscalation { caseId: string; level: EscalationLevel; reason: EscalationReason; cycle: number; at: Ms }

interface Facts {
  id: string; ref_no: string; department: string; dept_code: string; category: string; ward_code: string | null; ward: string | null; corporation: Corporation | null;
  filed_at: Date; sla_hours: number; me_too_count: number; claimed_at: Date | null; returned: boolean | null; answer: "confirm" | "reject" | null;
}

/** Writes one ready e-mail per escalation, in the transaction of the escalation. A second run changes nothing. */
export async function draftEmails(tx: Tx, escalations: readonly NewEscalation[]): Promise<void> {
  if (escalations.length === 0) return;
  const facts = await tx.query<Facts>(
    `select c.id, c.ref_no, d.name as department, d.code as dept_code, k.name as category, c.ward_code, w.name as ward, w.corporation, c.filed_at, c.sla_hours, c.me_too_count,
       l.submitted_at as claimed_at, l.returned, l.decision as answer
     from complaints c join departments d on d.id = c.department_id join categories k on k.id = c.category_id left join wards w on w.code = c.ward_code
     left join lateral (
       select x.submitted_at, v.decision, a.verdict in ('suspect','invalid') and not exists (select 1 from audit_overrides o where o.closure_id = x.id) as returned
       from closures x left join closure_audits a on a.closure_id = x.id left join citizen_verifications v on v.closure_id = x.id
       where x.complaint_id = c.id order by x.attempt desc limit 1) l on true
     where c.id = any($1::uuid[])`, [[...new Set(escalations.map((e) => e.caseId))]],
  );
  const byId = new Map(facts.map((f) => [f.id, f]));
  const offices = await listOffices(tx);
  const rows = escalations.flatMap((e) => {
    const f = byId.get(e.caseId);
    if (!f) return [];
    const office = pickOffice(offices, { deptCode: f.dept_code, category: f.category, wardCode: f.ward_code, corporation: f.corporation, level: e.level });
    const text = escalationEmail({
      refNo: f.ref_no, department: f.department, category: f.category, ward: f.ward && f.corporation ? wardLabel({ name: f.ward, corporation: f.corporation }) : null, officeName: office.name,
      level: e.level, reason: e.reason, at: e.at, filedAt: toMs(f.filed_at), openMs: e.at - toMs(f.filed_at), limitMs: f.sla_hours * HOUR,
      claimedAt: toMsOrNull(f.claimed_at), returned: f.returned ?? false, answer: f.answer, meToo: f.me_too_count,
    });
    return [{ complaint_id: f.id, office_id: office.officeId, level: e.level, cycle: e.cycle, to_email: office.email, ...text, created_at: new Date(e.at).toISOString() }];
  });
  await tx.query(
    `insert into email_drafts (complaint_id, office_id, level, cycle, to_email, subject, body, created_at)
     select complaint_id, office_id, level, cycle, to_email, subject, body, created_at
     from jsonb_to_recordset($1::jsonb) as r(complaint_id uuid, office_id uuid, level smallint, cycle smallint, to_email text, subject text, body text, created_at timestamptz)
     on conflict (complaint_id, level, cycle) do nothing`, [JSON.stringify(rows)],
  );
}

export interface DraftRow { id: string; refNo: string; level: number; office: string; hasAddress: boolean; subject: string; body: string; status: "draft" | "approved" | "sent" | "blocked"; reason: string | null; at: Ms }

/** Run with asUser: only a supervisor of the department and the admin get any rows. Newest first. Drafts from a
 *  time that the demo clock has left again would hide them, so those come last. */
export async function listDrafts(tx: Tx, site: string, only: { caseId?: string; limit?: number } = {}): Promise<DraftRow[]> {
  const rows = await tx.query<{ id: string; ref_no: string; level: number; office: string | null; to_email: string | null; subject: string; body: string; status: DraftRow["status"]; block_reason: string | null; created_at: Date }>(
    `select e.id, c.ref_no, e.level, o.name as office, e.to_email, e.subject, e.body, e.status, e.block_reason, e.created_at
     from email_drafts e join complaints c on c.id = e.complaint_id left join offices o on o.id = e.office_id
     where ($1::uuid is null or e.complaint_id = $1::uuid) order by e.created_at > app_now(), e.created_at desc, e.level desc, e.id limit $2`, [only.caseId ?? null, only.limit ?? 10],
  );
  return rows.map((r) => ({ id: r.id, refNo: r.ref_no, level: r.level, office: r.office ?? "No office on record", hasAddress: r.to_email !== null, subject: r.subject, body: withAddress(r.body, site), status: r.status, reason: r.block_reason, at: toMs(r.created_at) }));
}

/** A person approves, then the mail step decides. The approval is saved first, so two people cannot send it twice. */
export async function approveDraft(db: Db, user: SessionUser, id: string, site: string, send: (m: { officeAddress: string | null; subject: string; text: string }) => Promise<Delivery>): Promise<{ status: "sent" | "blocked"; reason: string | null }> {
  const draft = await db.asApp(async (tx) => {
    const [row] = await tx.query<{ department_id: string; status: DraftRow["status"]; to_email: string | null; subject: string; body: string }>(
      "select c.department_id, e.status, e.to_email, e.subject, e.body from email_drafts e join complaints c on c.id = e.complaint_id where e.id = $1 for update of e", [id]);
    if (!row || (user.role !== "admin" && row.department_id !== user.departmentId)) throw notFound();
    if (row.status === "sent" || row.status === "approved") throw conflict("This e-mail was already approved.");
    await tx.query("update email_drafts set status = 'approved', approved_by = $2, block_reason = null where id = $1", [id, user.id]);
    return row;
  });
  const result = await send({ officeAddress: draft.to_email, subject: draft.subject, text: withAddress(draft.body, site) });
  return db.asApp(async (tx) => {
    const status = result.sent ? "sent" : "blocked";
    const reason = result.sent ? null : result.reason;
    await tx.query("update email_drafts set status = $2, block_reason = $3, sent_at = $4::timestamptz where id = $1", [id, status, reason, result.sent ? new Date(await clockNow(tx)) : null]);
    return { status, reason };
  });
}
