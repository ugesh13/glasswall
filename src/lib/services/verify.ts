import { conflict } from "../api/errors";
import { DAY, type Ms, now as clockNow, toMs } from "../clock";
import type { Tx } from "../db/types";
import { escalationNotice, LEVEL_NAMES, rejectionLevel } from "../escalation";
import { advance, type Status } from "../state-machine";
import type { VerifyInput } from "../validation/schemas";
import { type CaseRow, logEvent, logHandoff, ownerForLevel, type SessionUser } from "./case-row";
import { lockOwnCase } from "./complaints";
import { draftEmails } from "./drafts";

export const VERIFY_WINDOW = 7 * DAY;
export const REOPEN_WINDOW = 14 * DAY;

export interface VerifyOutcome { status: Status; escalatedTo?: string; level?: number }

interface LatestClosure { id: string; officer_id: string; closer_role: string }

const latestClosure = async (tx: Tx, caseId: string): Promise<LatestClosure> => {
  const [c] = await tx.query<LatestClosure>(
    "select c.id, c.officer_id, p.role as closer_role from closures c join profiles p on p.id = c.officer_id where c.complaint_id = $1 order by c.attempt desc limit 1", [caseId],
  );
  if (!c) throw conflict("There is no closure to answer yet.");
  return c;
};

/** The only code path that can create resolved_confirmed. The database trigger checks it again. */
export async function verifyClosure(tx: Tx, user: SessionUser, caseId: string, input: VerifyInput, deviceHash: string | null): Promise<VerifyOutcome> {
  const row = await lockOwnCase(tx, user, caseId);
  const now = await clockNow(tx);
  if (row.status !== "awaiting_citizen_verification" || row.sla_stopped_at === null) throw conflict("This case is not waiting for your answer.");
  if (now > toMs(row.sla_stopped_at) + VERIFY_WINDOW) throw conflict("The 7-day window to answer has ended.");
  const closure = await latestClosure(tx, caseId);
  await tx.query(
    `insert into citizen_verifications (complaint_id, closure_id, citizen_id, decision, reason_code, comment, device_hash, created_at)
     values ($1, $2, $3, $4::verify_decision, $5, $6, $7, $8::timestamptz)`,
    [caseId, closure.id, user.id, input.decision, input.decision === "reject" ? (input.reasonCode ?? null) : null, input.comment || null, deviceHash, new Date(now)],
  );
  if (input.decision === "confirm") {
    const status = advance(row.status, ["resolved_confirmed"], "citizen");
    await tx.query("update complaints set status = $2::complaint_status, proven_at = $3::timestamptz where id = $1", [caseId, status, new Date(now)]);
    await logEvent(tx, { caseId, type: "verified_confirm", actor: user, at: now });
    return { status };
  }
  await logEvent(tx, { caseId, type: "verified_reject", actor: user, at: now, payload: { reasonCode: input.reasonCode } });
  return reopenAndEscalate(tx, row, closure, now);
}

/** A citizen may change their mind once, within 14 days of confirming. */
export async function reopenProven(tx: Tx, user: SessionUser, caseId: string, reasonCode: string, comment?: string): Promise<VerifyOutcome> {
  const row = await lockOwnCase(tx, user, caseId);
  const now = await clockNow(tx);
  if (row.status !== "resolved_confirmed" || row.proven_at === null) throw conflict("Only a case you confirmed can be reopened.");
  if (now > toMs(row.proven_at) + REOPEN_WINDOW) throw conflict("The 14 days to reopen this case have passed.");
  const [before] = await tx.query("select 1 from complaint_events where complaint_id = $1 and event_type = 'verified_reject' and payload ->> 'afterConfirm' = 'true' limit 1", [caseId]);
  if (before) throw conflict("This case was already reopened once after a confirmation.");
  await logEvent(tx, { caseId, type: "verified_reject", actor: user, at: now, payload: { reasonCode, afterConfirm: true, ...(comment ? { comment } : {}) } });
  return reopenAndEscalate(tx, row, await latestClosure(tx, caseId), now);
}

async function reopenAndEscalate(tx: Tx, row: CaseRow, closure: LatestClosure, now: Ms): Promise<VerifyOutcome> {
  const status = advance(row.status, ["rejected_reopened"], "citizen");
  const level = rejectionLevel(row.reopen_count, row.escalation_level, closure.closer_role === "supervisor");
  const owner = await ownerForLevel(tx, row.department_id, level);
  const cycle = row.reopen_count + 1;
  await tx.query(
    `update complaints set status = $2::complaint_status, owner_id = $3, escalation_level = $4, reopen_count = $5, sla_started_at = $6::timestamptz,
       paused_total_seconds = 0, paused_at = null, sla_stopped_at = null, proven_at = null,
       priority = case priority when 'low' then 'normal'::priority_level else 'urgent'::priority_level end
     where id = $1`,
    [row.id, status, owner.id, level, cycle, new Date(now)],
  );
  await tx.query(
    `insert into escalations (complaint_id, level, reason, cycle, from_owner, to_owner, triggered_at, notice)
     values ($1, $2, 'citizen_rejection', $3, $4, $5, $6::timestamptz, $7) on conflict do nothing`,
    [row.id, level, cycle, row.owner_id, level === 3 ? null : owner.id, new Date(now), escalationNotice(row.ref_no, level, "citizen_rejection")],
  );
  await logHandoff(tx, { caseId: row.id, from: row.owner_id, to: owner.id, kind: "reopen", reason: "Reopened after the citizen rejected the closure", at: now });
  const to = level === 3 ? LEVEL_NAMES[3] : owner.pseudonym;
  await logEvent(tx, { caseId: row.id, type: "escalated", actor: null, at: now, payload: { level, reason: "citizen_rejection", to } });
  await draftEmails(tx, [{ caseId: row.id, level, reason: "citizen_rejection", cycle, at: now }]);
  return { status, escalatedTo: LEVEL_NAMES[level], level };
}
