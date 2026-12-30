import { type Ms, toMs, toMsOrNull } from "../clock";
import type { Tx } from "../db/types";
import { type SlaState, slaState } from "../sla";
import type { Status } from "../state-machine";
import { type SlaColumns, slaOf } from "./case-row";

/** Everything here runs with asAnon, so the database itself guarantees that only public columns are read. */
export interface ScoreRow {
  code: string; department: string; filed: number; closed: number; proven: number; awaiting: number; closed_unverified: number; audit_supported: number; reopened_open: number; still_open: number;
  ever_reopened: number; closures_submitted: number; audit_flagged: number; citizen_rejected: number; overrides: number; sla_breached: number; escalated: number; sla_failures: number; median_hours_to_proven: number | null;
}

/** Null when there is nothing to divide by, so the page can say "no data" and not "0%". */
export const pct = (part: number, whole: number): number | null => (whole === 0 ? null : Math.round((1000 * part) / whole) / 10);

export const ratesOf = (r: ScoreRow) => ({
  provenPct: pct(r.proven, r.filed),
  closedUnprovenPct: pct(r.awaiting + r.closed_unverified, r.filed),
  rejectedPct: pct(r.citizen_rejected, r.closures_submitted),
  auditFlaggedPct: pct(r.audit_flagged, r.closures_submitted),
  slaBreachPct: pct(r.sla_breached, r.filed),
  closureVerificationRate: pct(r.proven, r.closed),
  reopenPct: pct(r.ever_reopened, r.filed),
});
export type Rates = ReturnType<typeof ratesOf>;
export type ScoreboardRow = ScoreRow & Rates;

const sumKeys = ["filed", "closed", "proven", "awaiting", "closed_unverified", "audit_supported", "reopened_open", "still_open", "ever_reopened", "closures_submitted", "audit_flagged", "citizen_rejected", "overrides", "sla_breached", "escalated", "sla_failures"] as const;
export const totalOf = (rows: readonly ScoreRow[]): ScoreboardRow => {
  const total = { code: "ALL", department: "All departments", median_hours_to_proven: null } as ScoreRow;
  for (const k of sumKeys) total[k] = rows.reduce((n, r) => n + r[k], 0);
  return { ...total, ...ratesOf(total) };
};

/** `from` and `to` are whole days in India, both included. */
export async function scoreboard(tx: Tx, range: { from?: string | undefined; to?: string | undefined } = {}): Promise<{ rows: ScoreboardRow[]; total: ScoreboardRow }> {
  const raw = await tx.query<ScoreRow>("select * from public_scoreboard($1::date::timestamp at time zone 'Asia/Kolkata', ($2::date + 1)::timestamp at time zone 'Asia/Kolkata') order by department", [range.from ?? null, range.to ?? null]);
  const rows = raw.map((r) => ({ ...r, median_hours_to_proven: r.median_hours_to_proven === null ? null : Number(r.median_hours_to_proven), ...ratesOf(r) }));
  return { rows, total: totalOf(rows) };
}

/** Cases that came in by voice: what the departments claim, and what the callers confirmed. Null when nobody has called. */
export async function phoneCounts(tx: Tx): Promise<{ filed: number; closed: number; proven: number } | null> {
  const rows = await tx.query<{ channel: string; filed: number; closed: number; proven: number }>("select * from public_channel_counts()");
  return rows.find((r) => r.channel === "phone") ?? null;
}

export const weekly = (tx: Tx, code: string): Promise<{ week_start: Date; filed: number; closed: number; proven: number; rejected: number }[]> =>
  tx.query("select * from public_department_weekly($1)", [code]);

export interface PublicFlag { kind: string; scope: string; dept_code: string | null; department: string | null; officer_pseudonym: string | null; zone: string | null; n: number; stat: number; threshold: number; computed_at: Date }
export const patterns = async (tx: Tx, code?: string): Promise<PublicFlag[]> =>
  (await tx.query<PublicFlag>(
    `select * from v_public_patterns where $1::text is null or dept_code = $1
     order by array_position(array['CHRONIC_DELAY','HIGH_REJECTION'], kind) nulls last, kind, array_position(array['department','zone','officer'], scope), stat desc`, [code ?? null],
  )).map((f) => ({ ...f, stat: Number(f.stat), threshold: Number(f.threshold) }));

type PublicRow = SlaColumns & {
  ref_no: string; dept_code: string; department: string; category: string; zone: string; priority: string; status: Status; escalation_level: number;
  filed_at: Date; closed_at: Date | null; proven_at: Date | null; owner_pseudonym: string | null;
};
export interface PublicCase {
  refNo: string; deptCode: string; department: string; category: string; zone: string; status: Status; level: number; reopenCount: number;
  filedAt: Ms; closedAt: Ms | null; provenAt: Ms | null; owner: string | null; sla: SlaState; slaStartedAt: Ms;
}
const toPublicCase = (r: PublicRow, now: Ms): PublicCase => ({
  refNo: r.ref_no, deptCode: r.dept_code, department: r.department, category: r.category, zone: r.zone, status: r.status, level: r.escalation_level, reopenCount: r.reopen_count,
  filedAt: toMs(r.filed_at), closedAt: toMsOrNull(r.closed_at), provenAt: toMsOrNull(r.proven_at), owner: r.owner_pseudonym, sla: slaState(slaOf(r), now), slaStartedAt: toMs(r.sla_started_at),
});

export interface PublicCustody { holder: string; kind: string; from: Ms; until: Ms | null; hours: number }
export interface PublicEvent { type: string; role: string; actor: string | null; at: Ms }

export async function publicCase(tx: Tx, now: Ms, ref: string): Promise<{ case: PublicCase; custody: PublicCustody[]; timeline: PublicEvent[] } | null> {
  const [row] = await tx.query<PublicRow>("select * from v_public_complaints where ref_no = $1", [ref]);
  if (!row) return null;
  const custody = await tx.query<{ holder: string; kind: string; held_from: Date; held_until: Date | null; hours_held: number }>("select holder, kind, held_from, held_until, hours_held from v_public_custody where ref_no = $1 order by held_from", [ref]);
  const timeline = await tx.query<{ event_type: string; actor_role: string; actor_pseudonym: string | null; created_at: Date }>("select event_type, actor_role, actor_pseudonym, created_at from v_public_timeline where ref_no = $1 order by created_at, seq", [ref]);
  return {
    case: toPublicCase(row, now),
    custody: custody.map((h) => ({ holder: h.holder, kind: h.kind, from: toMs(h.held_from), until: toMsOrNull(h.held_until), hours: Number(h.hours_held) })),
    timeline: timeline.map((e) => ({ type: e.event_type, role: e.actor_role, actor: e.actor_pseudonym, at: toMs(e.created_at) })),
  };
}

export async function publicComplaints(tx: Tx, now: Ms, q: { dept?: string | null; status?: string | null; offset: number; limit: number }): Promise<PublicCase[]> {
  const rows = await tx.query<PublicRow>(
    "select * from v_public_complaints where ($1::text is null or dept_code = $1) and ($2::text is null or status::text = $2) order by filed_at desc, ref_no desc limit $3 offset $4", [q.dept ?? null, q.status ?? null, q.limit, q.offset],
  );
  return rows.map((r) => toPublicCase(r, now));
}

export type WallState = "proven" | "unproven" | "rejected" | "open";
/** An even spread of cases for the glass wall: every n-th case, newest last. */
export async function wall(tx: Tx, count: number): Promise<{ refNo: string; state: WallState }[]> {
  return tx.query(
    `select ref_no as "refNo", state from (
       select ref_no, filed_at, ntile($1) over (order by filed_at, ref_no) as tile, row_number() over (order by filed_at, ref_no) as rn,
         case when status = 'resolved_confirmed' then 'proven' when status in ('awaiting_citizen_verification','closed_unverified') then 'unproven'
              when reopen_count > 0 then 'rejected' else 'open' end as state from v_public_complaints) t
     where rn in (select max(rn) from (select ntile($1) over (order by filed_at, ref_no) as tile, row_number() over (order by filed_at, ref_no) as rn from v_public_complaints) m group by tile) order by rn`, [count],
  );
}

export interface MetricsRun { run_id: string; run_at: Date; git_sha: string | null; model: string | null; prompt_version: string | null; dataset_version: string | null; split?: "dev" | "test" | "stress"; results: unknown }
export const latestMetrics = async (tx: Tx): Promise<MetricsRun | null> =>
  (await tx.query<MetricsRun>("select run_id, run_at, git_sha, model, prompt_version, dataset_version, results from v_public_metrics"))[0] ?? null;

/** The newest run of every model and split, held-out runs first. The split "stress" has results of another shape. */
export const metricRuns = (tx: Tx): Promise<MetricsRun[]> =>
  tx.query("select run_id, run_at, git_sha, model, prompt_version, dataset_version, split, results from v_public_metric_runs order by split desc, run_at desc");

/** A finished case that was closed, rejected and only then really fixed. The landing page tells its story. */
export const exampleCase = async (tx: Tx): Promise<string | null> =>
  (await tx.query<{ ref_no: string }>(
    `select ref_no from v_public_complaints where status = 'resolved_confirmed' and reopen_count = 1 and escalation_level between 1 and 2
     order by (dept_code = 'ROA') desc, filed_at desc, ref_no limit 1`,
  ))[0]?.ref_no ?? null;
