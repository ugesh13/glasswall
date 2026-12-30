import { DAY, type Ms, now as clockNow, SECOND, toMs } from "../clock";
import type { Tx } from "../db/types";
import { computeEscalations, type EscalationLevel, escalationNotice, type EscalationReason, LADDER, LEVEL_NAMES } from "../escalation";
import {
  BURST_REJECTIONS, BURST_WINDOW, detectBurstRejection, detectDuplicateFlood, detectSelfConfirm, detectTemplateText,
  FLOOD_MIN, FLOOD_WINDOW, type IntegrityFlag, TEMPLATE_CITIZENS, TEMPLATE_MIN, TEMPLATE_WINDOW,
} from "../integrity";
import { BOILERPLATE_MIN_REPEATS, BURST_CLOSURES, BURST_MAX_MEDIAN_LENGTH, computePatternFlags, largestBurst, type Scope, type ScopeStats } from "../patterns";
import { REOPEN_FACTOR } from "../sla";
import { WITH_DEPARTMENT } from "../state-machine";
import { type CaseRow, escalationInputOf, type StaffRow } from "./case-row";
import { draftEmails } from "./drafts";
import { VERIFY_WINDOW } from "./verify";

export interface SweepResult { escalations: number; expired: number; patternFlags: number | null; integrityFlags: number | null }

/** Runs on every clock advance, on the cron, and when a staff queue loads. Safe to run twice. */
export async function runSweep(tx: Tx, scope: "deadlines" | "everything"): Promise<SweepResult> {
  // This row is also the lock of a full check. Two at the same time would both delete the old flags and both
  // write the new ones, and every flag would stand there twice. Real time, also when the demo clock was moved.
  if (scope === "everything") await tx.query("update app_settings set last_sweep_at = now() where id = 1");
  const now = await clockNow(tx);
  const escalations = await escalateBreaches(tx, now);
  const expired = await expireWindows(tx, now);
  if (scope === "deadlines") return { escalations, expired, patternFlags: null, integrityFlags: null };
  // Every counter's name holds a salted hash of a network address. The longest window is one day.
  await tx.query("delete from rate_limits where window_start < now() - interval '2 days'");
  // What callers said is kept for 7 real days (docs/Phone.md).
  await tx.query("delete from phone_intakes where started_at < now() - interval '7 days'");
  return { escalations, expired, patternFlags: await refreshPatternFlags(tx, now), integrityFlags: await refreshIntegrityFlags(tx, now) };
}

interface Due extends CaseRow { last_event_at: Date | null }

/** Also called for one case just before its clock stops or pauses: a case with a stopped clock is
 *  skipped here, so a deadline missed since the last sweep would otherwise never be recorded. */
export async function escalateBreaches(tx: Tx, now: Ms, caseId: string | null = null): Promise<number> {
  const due = await tx.query<Due>(
    `select c.*, (select max(e.created_at) from complaint_events e where e.complaint_id = c.id) as last_event_at
     from complaints c
     where c.status = any($1::complaint_status[]) and c.paused_at is null and c.sla_stopped_at is null and c.escalation_level < 3
       and extract(epoch from $2::timestamptz - c.sla_started_at) - c.paused_total_seconds
           >= c.sla_hours * 3600.0 * (case when c.reopen_count > 0 then $3::numeric else 1 end) * ($4::numeric[])[c.escalation_level + 1]
       and ($5::uuid is null or c.id = $5::uuid)
     order by c.id for update of c`,
    [WITH_DEPARTMENT, new Date(now), REOPEN_FACTOR, LADDER.map((s) => s.share), caseId],
  );
  if (due.length === 0) return 0;
  const supervisors = await tx.query<StaffRow>("select id, role, pseudonym, is_head, department_id from profiles where role = 'supervisor' order by pseudonym desc");
  const owners = new Map(supervisors.map((s) => [`${s.department_id}:${s.is_head}`, s]));

  const rows = due.flatMap((c) => {
    let from = c.owner_id;
    let after = toMs(c.last_event_at ?? c.filed_at);
    return computeEscalations(escalationInputOf(c), now).map((a) => {
      const owner = owners.get(`${c.department_id}:${a.level >= 2}`);
      if (!owner) throw new Error(`department ${c.department_id} has no supervisor or head`);
      // Dated when the limit was crossed, but never earlier than something already on the timeline.
      const at = Math.min(now, Math.max(a.dueAt, after + 1));
      after = at;
      const row = {
        complaint_id: c.id, level: a.level, reason: a.reason, cycle: c.reopen_count, from_owner: from, to_owner: a.level === 3 ? null : owner.id,
        holder: owner.id, at: new Date(at).toISOString(), notice: escalationNotice(c.ref_no, a.level, a.reason),
        to_label: a.level === 3 ? LEVEL_NAMES[3] : owner.pseudonym,
      };
      from = owner.id;
      return row;
    });
  });
  const json = JSON.stringify(rows);
  const shape = "jsonb_to_recordset($1::jsonb) as r(complaint_id uuid, level smallint, reason escalation_reason, cycle smallint, from_owner uuid, to_owner uuid, holder uuid, at timestamptz, notice text, to_label text)";
  // `new_rows` is the exactly-once guard: every other write below follows from it.
  const fresh = await tx.query<{ caseId: string; level: EscalationLevel; reason: EscalationReason; cycle: number; at: Date }>(
    `with r as (select * from ${shape}),
     new_rows as (
       insert into escalations (complaint_id, level, reason, cycle, from_owner, to_owner, triggered_at, notice)
       select complaint_id, level, reason, cycle, from_owner, to_owner, at, notice from r
       on conflict do nothing returning complaint_id, level
     ), fresh as (select r.* from r join new_rows using (complaint_id, level)),
     events as (
       insert into complaint_events (complaint_id, event_type, actor_role, payload, created_at)
       select complaint_id, 'escalated', 'system', jsonb_build_object('level', level, 'reason', reason, 'to', to_label), at from fresh order by at
     ), moves as (
       insert into handoffs (complaint_id, from_officer, to_officer, kind, reason, created_at)
       select complaint_id, from_owner, holder, 'escalation', 'Escalated automatically: time limit missed', at from fresh
       where from_owner is distinct from holder
     ), top as (select distinct on (complaint_id) complaint_id, level, holder from fresh order by complaint_id, level desc),
     cases as (
       update complaints c set escalation_level = top.level, owner_id = top.holder,
         status = case when c.status = 'filed' then 'assigned'::complaint_status else c.status end
       from top where top.complaint_id = c.id
     )
     select complaint_id as "caseId", level, reason, cycle, at from fresh`,
    [json],
  );
  await draftEmails(tx, fresh.map((f) => ({ ...f, at: toMs(f.at) })));
  return fresh.length;
}

/** No answer in 7 days: closed, but never counted as proven. */
export async function expireWindows(tx: Tx, now: Ms): Promise<number> {
  const [r] = await tx.query<{ n: number }>(
    `with gone as (
       update complaints set status = 'closed_unverified'
       where status = 'awaiting_citizen_verification' and sla_stopped_at + make_interval(secs => $2) < $1::timestamptz
       returning id, sla_stopped_at + make_interval(secs => $2) as at
     ), logged as (
       insert into complaint_events (complaint_id, event_type, actor_role, created_at) select id, 'auto_expired', 'system', at from gone
     ) select count(*)::int as n from gone`,
    [new Date(now), VERIFY_WINDOW / SECOND],
  );
  return r?.n ?? 0;
}

interface StatRow {
  scope: Scope; department_id: string | null; officer: string | null; pseudonym: string | null; zone: string | null; cases: number; breached: number;
  median_hours: number | null; closures: number; rejected: number; overrides: number; repeated: number; closed_cases: number; closed_unverified: number;
}

/** One pass per scope. "Hours" is the time that counted against the department on the SLA clock. */
const STATS_SQL = `
  with rep as (
    select c.id, count(*) over (partition by x.department_id, c.remark_key) >= $2 as repeated
    from closures c join complaints x on x.id = c.complaint_id
  ), cl as (
    select c.complaint_id, c.officer_id, rep.repeated,
      exists (select 1 from citizen_verifications v where v.closure_id = c.id and v.decision = 'reject') as rejected,
      exists (select 1 from audit_overrides o where o.closure_id = c.id) as overridden
    from closures c join rep on rep.id = c.id
  ), per_case as (
    select c.id, c.department_id, c.zone, c.status, c.closed_at,
      exists (select 1 from escalations e where e.complaint_id = c.id and e.reason = 'sla_breach') as breached,
      extract(epoch from coalesce(c.sla_stopped_at, c.paused_at, $1::timestamptz) - c.sla_started_at) / 3600 - c.paused_total_seconds / 3600.0 as hours,
      coalesce(k.n, 0) as closures, coalesce(k.rejected, 0) as rejected, coalesce(k.overridden, 0) as overridden, coalesce(k.repeated, 0) as repeated
    from complaints c left join (
      select complaint_id, count(*) as n, count(*) filter (where rejected) as rejected, count(*) filter (where overridden) as overridden,
             count(*) filter (where repeated) as repeated from cl group by complaint_id) k on k.complaint_id = c.id
    where c.is_synthetic
  ), by_place as (
    select case when grouping(zone) = 1 then 'department' else 'zone' end as scope, department_id, zone,
      count(*)::int as cases, count(*) filter (where breached)::int as breached,
      percentile_cont(0.5) within group (order by hours) as median_hours,
      sum(closures)::int as closures, sum(rejected)::int as rejected, sum(overridden)::int as overrides, sum(repeated)::int as repeated,
      count(*) filter (where closed_at is not null)::int as closed_cases, count(*) filter (where status = 'closed_unverified')::int as closed_unverified
    from per_case group by grouping sets ((department_id), (zone))
  ), held as (
    select h.to_officer, h.complaint_id, sum(extract(epoch from coalesce(h.until, least(c.sla_stopped_at, $1::timestamptz), $1::timestamptz) - h.created_at) / 3600) as hours
    from (select *, lead(created_at) over (partition by complaint_id order by created_at, id) as until from handoffs) h
    join complaints c on c.id = h.complaint_id group by h.to_officer, h.complaint_id
  ), by_officer as (
    select p.id, p.pseudonym, p.department_id, count(*)::int as cases, percentile_cont(0.5) within group (order by greatest(held.hours, 0)) as median_hours,
      count(*) filter (where exists (select 1 from escalations e where e.complaint_id = held.complaint_id and e.reason = 'sla_breach' and e.level = 1 and e.from_owner = p.id))::int as breached,
      count(*) filter (where c.closed_at is not null)::int as closed_cases, count(*) filter (where c.status = 'closed_unverified')::int as closed_unverified
    from held join profiles p on p.id = held.to_officer and p.role = 'officer' join complaints c on c.id = held.complaint_id
    group by p.id, p.pseudonym, p.department_id
  ), officer_closures as (
    select officer_id, count(*)::int as closures, count(*) filter (where rejected)::int as rejected,
      count(*) filter (where overridden)::int as overrides, count(*) filter (where repeated)::int as repeated from cl group by officer_id
  )
  select scope, department_id, null::uuid as officer, null as pseudonym, zone, cases, breached, median_hours, closures, rejected, overrides, repeated, closed_cases, closed_unverified from by_place
  union all
  select 'officer', o.department_id, o.id, o.pseudonym, null, o.cases, o.breached, o.median_hours, coalesce(k.closures, 0), coalesce(k.rejected, 0),
    coalesce(k.overrides, 0), coalesce(k.repeated, 0), o.closed_cases, o.closed_unverified
  from by_officer o left join officer_closures k on k.officer_id = o.id`;

const median = (values: number[]): number => {
  const s = values.sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length === 0 ? 0 : s.length % 2 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
};

export async function refreshPatternFlags(tx: Tx, now: Ms): Promise<number> {
  const rows = await tx.query<StatRow>(STATS_SQL, [new Date(now), BOILERPLATE_MIN_REPEATS]);
  // Only officers with enough short remarks can possibly have a burst.
  const short = await tx.query<{ officer_id: string; at: Date; length: number }>(
    `select officer_id, submitted_at as at, char_length(remark) as length from closures where officer_id in (
       select officer_id from closures where char_length(remark) < $1 group by officer_id having count(*) >= $2 / 2)`, [BURST_MAX_MEDIAN_LENGTH, BURST_CLOSURES],
  );
  const byOfficer = Map.groupBy(short, (s) => s.officer_id);
  const stats: ScopeStats[] = rows.map((r) => ({
    scope: r.scope, departmentId: r.scope === "zone" ? null : r.department_id, officerPseudonym: r.pseudonym, zone: r.scope === "zone" ? r.zone : null,
    cases: r.cases, breached: r.breached, medianHours: r.median_hours === null ? null : Number(r.median_hours), closures: r.closures, rejected: r.rejected,
    overrides: r.overrides, repeatedRemarks: r.repeated, closedCases: r.closed_cases, closedUnverified: r.closed_unverified,
    largestBurst: r.officer ? largestBurst((byOfficer.get(r.officer) ?? []).map((s) => ({ at: toMs(s.at), length: s.length }))) : 0,
  }));
  const medianFor = (scope: Scope) => median(stats.filter((s) => s.scope === scope && s.medianHours !== null).map((s) => s.medianHours as number));
  const flags = computePatternFlags(stats, { department: medianFor("department"), officer: medianFor("officer"), zone: medianFor("zone") });
  await tx.query("delete from pattern_flags");
  await tx.query(
    `insert into pattern_flags (kind, scope, department_id, officer_pseudonym, zone, n, stat, threshold, computed_at)
     select r.kind, r.scope, r."departmentId", r."officerPseudonym", r.zone, r.n, round(r.stat, 4), round(r.threshold, 4), $2::timestamptz
     from jsonb_to_recordset($1::jsonb) as r(kind text, scope text, "departmentId" uuid, "officerPseudonym" text, zone text, n int, stat numeric, threshold numeric)`,
    [JSON.stringify(flags), new Date(now)],
  );
  return flags.length;
}

/** SQL narrows the search to the few people who could possibly match; the tested detectors decide. */
export async function refreshIntegrityFlags(tx: Tx, now: Ms): Promise<number> {
  const since = (ms: number) => new Date(now - ms);
  const filings = await tx.query<{ id: string; citizen_id: string; department_id: string; text: string; filed_at: Date; flood: boolean; template: boolean }>(
    `with f as (select id, citizen_id, department_id, title || ' ' || description as text, filed_at from complaints where filed_at > $1::timestamptz),
     floods as (select citizen_id from f where filed_at > $2::timestamptz group by citizen_id having count(*) >= $3),
     templates as (select department_id from f group by department_id having count(*) >= $4 and count(distinct citizen_id) >= $5)
     select f.*, citizen_id in (select citizen_id from floods) as flood, department_id in (select department_id from templates) as template
     from f where citizen_id in (select citizen_id from floods) or department_id in (select department_id from templates)`,
    [since(TEMPLATE_WINDOW + DAY), since(2 * FLOOD_WINDOW), FLOOD_MIN, TEMPLATE_MIN, TEMPLATE_CITIZENS],
  );
  const texts = filings.map((f) => ({ id: f.id, citizenId: f.citizen_id, departmentId: f.department_id, text: f.text, filedAt: toMs(f.filed_at), flood: f.flood, template: f.template }));
  const rejections = await tx.query<{ complaint_id: string; citizen_id: string; created_at: Date }>(
    `select complaint_id, citizen_id, created_at from citizen_verifications where decision = 'reject' and created_at > $1::timestamptz
       and citizen_id in (select citizen_id from citizen_verifications where decision = 'reject' and created_at > $1::timestamptz group by citizen_id having count(*) >= $2)`,
    [since(DAY + BURST_WINDOW), BURST_REJECTIONS],
  );
  const confirms = await tx.query<{ complaint_id: string; v: string; c: string; closed: Date; confirmed: Date }>(
    `select v.complaint_id, v.device_hash as v, c.device_hash as c, c.submitted_at as closed, v.created_at as confirmed
     from citizen_verifications v join closures c on c.id = v.closure_id and c.device_hash = v.device_hash where v.decision = 'confirm'`,
  );
  return storeIntegrityFlags(tx, [
    ...detectDuplicateFlood(texts.filter((t) => t.flood)),
    ...detectTemplateText(texts.filter((t) => t.template)),
    ...detectBurstRejection(rejections.map((r) => ({ complaintId: r.complaint_id, citizenId: r.citizen_id, at: toMs(r.created_at) }))),
    ...detectSelfConfirm(confirms.map((c) => ({ complaintId: c.complaint_id, confirmDevice: c.v, closureDevice: c.c, closedAt: toMs(c.closed), confirmedAt: toMs(c.confirmed) }))),
  ]);
}

/** A case or person already flagged for the same evidence is not flagged again. */
async function storeIntegrityFlags(tx: Tx, flags: IntegrityFlag[]): Promise<number> {
  if (flags.length === 0) return 0;
  const rows = await tx.query(
    `insert into integrity_flags (kind, subject_type, subject_id, score, details, created_at)
     select r.kind, r."subjectType", r."subjectId", r.score, jsonb_build_object('complaintIds', r."complaintIds"), r.at
     from jsonb_to_recordset($1::jsonb) as r(kind text, "subjectType" text, "subjectId" text, score numeric, "complaintIds" jsonb, at timestamptz)
     where not exists (select 1 from integrity_flags f where f.kind = r.kind and f.subject_id = r."subjectId" and f.details -> 'complaintIds' ->> 0 = r."complaintIds" ->> 0)
     returning id`,
    [JSON.stringify(flags.map((f) => ({ ...f, at: new Date(f.at).toISOString() })))],
  );
  return rows.length;
}

