import { ApiError, conflict, forbidden, invalid, notFound } from "../api/errors";
import { type Ms, now as clockNow, toMs, SECOND } from "../clock";
import type { Tx } from "../db/types";
import { advance, staffActions, type StaffAction, type Status, verdictOf } from "../state-machine";
import { matchWards, wardLabel } from "../directory/wards";
import { scrubPII } from "../scrub";
import { sameThing, similarity } from "../text";
import type { z } from "zod";
import { CONSENT_VERSION, type FileComplaintInput, type Assign, type Handoff } from "../validation/schemas";
import { type CaseRow, lockCase, logEvent, logHandoff, type SessionUser, staffMember } from "./case-row";
import { listWards } from "./directory";
import { escalateBreaches } from "./sweep";

export const DUPLICATE_SIMILARITY = 0.6;
/** Low, because the answer is only a question: is this the same problem? The person decides. */
export const SAME_PROBLEM = 0.3;

export interface Where { wardCode: string | null; locality: string | null; channel: "web" | "phone" }

/** The ward behind the words in the form. Several fitting wards are a question back to the person, not a guess. */
async function whereOf(tx: Tx, locality: string | undefined): Promise<Where> {
  if (!locality) return { wardCode: null, locality: null, channel: "web" };
  const area = matchWards(locality, await listWards(tx));
  if (area.kind === "several") {
    const names = area.wards.slice(0, 6).map(wardLabel).join(", ");
    throw invalid({ locality: `More than one ward fits. Write one of these, or leave the field empty: ${names}` });
  }
  return { wardCode: area.kind === "one" ? area.ward.code : null, locality: scrubPII(locality).slice(0, 120), channel: "web" };
}

interface Reported { id: string; ref_no: string; title: string; description: string; me_too_count: number }
/** An open case of somebody else about the same thing in the same ward. Only its number may leave this file. */
async function reportedByOthers(tx: Tx, user: SessionUser, input: FileComplaintInput, where: Where): Promise<Reported | undefined> {
  if (!where.wardCode) return undefined;
  const open = await tx.query<Reported>(
    `select id, ref_no, title, description, me_too_count from complaints where ward_code = $1 and category_id = $2 and citizen_id <> $3
       and status not in ('awaiting_citizen_verification','resolved_confirmed','closed_unverified') order by filed_at limit 100`, [where.wardCode, input.categoryId, user.id],
  );
  return open.find((o) => sameThing(`${o.title} ${o.description}`, `${input.title} ${input.description}`) >= SAME_PROBLEM);
}

/** "Me too": adds a person to a case that somebody else filed. The case is looked up again here, so nobody can
 *  name a case of their choice. Neither person learns who the other one is or what they wrote. */
export async function joinComplaint(tx: Tx, user: SessionUser, input: FileComplaintInput, place?: Where): Promise<{ joined: true; refNo: string; people: number }> {
  if (user.role !== "citizen") throw forbidden("Only citizens can file complaints.");
  const found = await reportedByOthers(tx, user, input, place ?? (await whereOf(tx, input.locality)));
  if (!found) throw conflict("That case is not open any more. Please file your own complaint.");
  const now = await clockNow(tx);
  const added = await tx.query("insert into me_toos (complaint_id, citizen_id, ref_no, created_at) values ($1, $2, $3, $4::timestamptz) on conflict do nothing returning 1", [found.id, user.id, found.ref_no, new Date(now)]);
  let count = found.me_too_count;
  if (added.length > 0) {
    const [row] = await tx.query<{ n: number }>("update complaints set me_too_count = me_too_count + 1 where id = $1 returning me_too_count as n", [found.id]);
    count = row?.n ?? count + 1;
    await logConsent(tx, user);
    await logEvent(tx, { caseId: found.id, type: "me_too", actor: null, at: now });
  }
  return { joined: true, refNo: found.ref_no, people: count + 1 };
}

const logConsent = (tx: Tx, user: SessionUser) => tx.query("insert into consent_log (profile_id, document, version) values ($1, 'privacy', $2), ($1, 'terms', $2)", [user.id, CONSENT_VERSION]);

export async function fileComplaint(tx: Tx, user: SessionUser, input: FileComplaintInput, place?: Where): Promise<{ id: string; refNo: string }> {
  if (user.role !== "citizen") throw forbidden("Only citizens can file complaints.");
  const now = await clockNow(tx);
  const where = place ?? (await whereOf(tx, input.locality));
  const [category] = await tx.query<{ department_id: string; sla_hours: number }>(
    "select c.department_id, s.sla_hours from categories c join sla_policies s on s.department_id = c.department_id and s.priority = $2::priority_level where c.id = $1",
    [input.categoryId, input.priority],
  );
  if (!category || category.department_id !== input.departmentId) throw invalid({ categoryId: "This category belongs to another department" });

  const open = await tx.query<{ id: string; ref_no: string; title: string; description: string }>(
    "select id, ref_no, title, description from complaints where citizen_id = $1 and status not in ('resolved_confirmed','closed_unverified') order by filed_at desc limit 50",
    [user.id],
  );
  const twin = open.find((o) => similarity(`${o.title} ${o.description}`, `${input.title} ${input.description}`) >= DUPLICATE_SIMILARITY);
  if (twin && !input.fileAnyway) {
    throw new ApiError(409, "POSSIBLE_DUPLICATE", `This looks similar to ${twin.ref_no}, which is still open.`, { existing: { id: twin.id, refNo: twin.ref_no } });
  }

  const reported = input.fileAnyway ? undefined : await reportedByOthers(tx, user, input, where);
  if (reported) {
    throw new ApiError(409, "SAME_PROBLEM", `Somebody in this ward already reported this: ${reported.ref_no}.`, { reported: { refNo: reported.ref_no, people: reported.me_too_count + 1 } });
  }

  const [created] = await tx.query<{ id: string; ref_no: string }>(
    `insert into complaints (ref_no, citizen_id, department_id, category_id, title, description, zone, priority, filed_at, sla_hours, sla_started_at, ward_code, locality_text, channel)
     values (next_ref_no($2), $1, $2, $3, $4, $5, $6, $7::priority_level, $8::timestamptz, $9, $8::timestamptz, $10, $11, $12) returning id, ref_no`,
    [user.id, input.departmentId, input.categoryId, input.title, input.description, input.zone, input.priority, new Date(now), category.sla_hours, where.wardCode, where.locality, where.channel],
  );
  if (!created) throw new Error("insert returned no row");
  await logConsent(tx, user);
  await logEvent(tx, { caseId: created.id, type: "filed", actor: user, at: now, payload: input.urgentReason ? { urgentReason: input.urgentReason } : {} });
  if (twin) await logEvent(tx, { caseId: created.id, type: "flagged", actor: null, at: now, payload: { kind: "possible_duplicate", similarTo: twin.ref_no } });
  return { id: created.id, refNo: created.ref_no };
}

interface ActionFacts { last_verdict: string | null; submitted_at: Date | null; unacknowledged: boolean }

/** Loads and locks the case, then checks the one shared rule set (state-machine.ts). */
export async function lockForStaff(tx: Tx, user: SessionUser, caseId: string, action: StaffAction): Promise<CaseRow> {
  if (user.role !== "officer" && user.role !== "supervisor") throw forbidden();
  const row = await lockCase(tx, caseId);
  if (!row || row.department_id !== user.departmentId) throw notFound();
  const [facts] = await tx.query<ActionFacts>(
    `select l.verdict as last_verdict, l.submitted_at, exists (select 1 from escalations e where e.complaint_id = $1 and e.acknowledged_at is null and (e.to_owner = $2 or $3)) as unacknowledged
     from (select 1) one left join (
       select a.verdict, c.submitted_at from closures c left join closure_audits a on a.closure_id = c.id where c.complaint_id = $1 order by c.attempt desc limit 1) l on true`,
    [caseId, user.id, user.role === "supervisor"],
  );
  const lastVerdict = facts?.submitted_at ? verdictOf(facts.last_verdict, toMs(facts.submitted_at), await clockNow(tx)) : null;
  const allowed = staffActions({
    status: row.status, ownerId: row.owner_id, viewerId: user.id, viewerRole: user.role,
    lastVerdict, unacknowledgedEscalation: facts?.unacknowledged ?? false,
  });
  if (allowed.includes(action)) return row;
  // Tell "not your case" (403) apart from "not possible right now" (409).
  const asOwner = staffActions({ status: row.status, ownerId: user.id, viewerId: user.id, viewerRole: user.role, lastVerdict, unacknowledgedEscalation: true });
  if (row.owner_id !== user.id && asOwner.includes(action)) throw forbidden("Only the officer who holds this case can do that.");
  throw conflict(`This is not possible while the case is "${row.status.replace(/_/g, " ")}".`);
}

/** The officer whose closure the citizen rejected may not get the same case back. */
async function assertNotRejectedCloser(tx: Tx, caseId: string, officerId: string): Promise<void> {
  const [hit] = await tx.query("select 1 from closures c join citizen_verifications v on v.closure_id = c.id and v.decision = 'reject' where c.complaint_id = $1 and c.officer_id = $2 limit 1", [caseId, officerId]);
  if (hit) throw invalid({ toOfficerId: "The citizen rejected this officer's closure. Choose someone else." });
}

const afterAssignment = (status: Status): Status =>
  status === "filed" ? advance(status, ["assigned"], "staff") : status === "rejected_reopened" ? advance(status, ["in_progress"], "staff") : status;

async function moveTo(tx: Tx, user: SessionUser, row: CaseRow, to: { id: string; pseudonym: string }, kind: "assign" | "handoff", reason: string, now: Ms): Promise<Status> {
  const status = afterAssignment(row.status);
  await tx.query("update complaints set owner_id = $2, status = $3::complaint_status where id = $1", [row.id, to.id, status]);
  await logHandoff(tx, { caseId: row.id, from: row.owner_id, to: to.id, kind, reason, at: now });
  await logEvent(tx, { caseId: row.id, type: kind === "assign" ? "assigned" : "handoff", actor: user, at: now, payload: { to: to.pseudonym, reason } });
  return status;
}

export async function assign(tx: Tx, user: SessionUser, caseId: string, input: z.infer<typeof Assign>): Promise<{ status: Status }> {
  const targetId = input.officerId ?? user.id;
  if (user.role === "officer" && targetId !== user.id) throw forbidden("Officers can only assign cases to themselves.");
  const row = await lockForStaff(tx, user, caseId, user.role === "supervisor" ? "reassign" : "assign_self");
  const target = await staffMember(tx, targetId);
  if (!target) throw invalid({ officerId: "Unknown officer" });
  if (target.department_id !== row.department_id) throw forbidden("That officer works in another department.");
  if (target.id === row.owner_id) throw invalid({ officerId: "This officer already holds the case" });
  await assertNotRejectedCloser(tx, caseId, target.id);
  const now = await clockNow(tx);
  const first = row.owner_id === null;
  const reason = target.id === user.id ? "Picked up from the department queue" : "Assigned by the supervisor";
  return { status: await moveTo(tx, user, row, target, first ? "assign" : "handoff", reason, now) };
}

export async function handoff(tx: Tx, user: SessionUser, caseId: string, input: z.infer<typeof Handoff>): Promise<{ status: Status }> {
  const row = await lockForStaff(tx, user, caseId, "handoff");
  const target = await staffMember(tx, input.toOfficerId);
  if (!target) throw invalid({ toOfficerId: "Unknown officer" });
  if (target.department_id !== row.department_id) throw forbidden("Hand-offs stay inside the department.");
  if (target.id === row.owner_id) throw invalid({ toOfficerId: "This officer already holds the case" });
  await assertNotRejectedCloser(tx, caseId, target.id);
  return { status: await moveTo(tx, user, row, target, "handoff", input.reason, await clockNow(tx)) };
}

export async function requestInfo(tx: Tx, user: SessionUser, caseId: string, question: string): Promise<{ status: Status }> {
  const row = await lockForStaff(tx, user, caseId, "request_info");
  const path: Status[] = row.status === "in_progress" ? ["pending_citizen_info"] : ["in_progress", "pending_citizen_info"];
  const status = advance(row.status, path, "staff");
  const now = await clockNow(tx);
  await escalateBreaches(tx, now, caseId);
  await tx.query("update complaints set status = $2::complaint_status, paused_at = $3::timestamptz where id = $1", [caseId, status, new Date(now)]);
  await logEvent(tx, { caseId, type: "info_requested", actor: user, at: now, payload: { question } });
  return { status };
}

export async function lockOwnCase(tx: Tx, user: SessionUser, caseId: string): Promise<CaseRow> {
  if (user.role !== "citizen") throw forbidden("Only the citizen who filed this complaint can do that.");
  const row = await lockCase(tx, caseId);
  if (!row || row.citizen_id !== user.id) throw notFound();
  return row;
}

export async function answerInfo(tx: Tx, user: SessionUser, caseId: string, text: string): Promise<{ status: Status }> {
  const row = await lockOwnCase(tx, user, caseId);
  if (row.status !== "pending_citizen_info" || row.paused_at === null) throw conflict("The department is not waiting for an answer from you.");
  const status = advance(row.status, ["in_progress"], "citizen");
  const now = await clockNow(tx);
  const paused = Math.max(0, Math.round((now - toMs(row.paused_at)) / SECOND));
  await tx.query("update complaints set status = $2::complaint_status, paused_at = null, paused_total_seconds = paused_total_seconds + $3::bigint where id = $1", [caseId, status, paused]);
  await logEvent(tx, { caseId, type: "info_received", actor: user, at: now, payload: { text } });
  return { status };
}

export async function acknowledge(tx: Tx, user: SessionUser, caseId: string): Promise<{ acknowledged: number }> {
  await lockForStaff(tx, user, caseId, "acknowledge");
  const now = await clockNow(tx);
  const rows = await tx.query("update escalations set acknowledged_at = $2::timestamptz where complaint_id = $1 and acknowledged_at is null returning id", [caseId, new Date(now)]);
  return { acknowledged: rows.length };
}
