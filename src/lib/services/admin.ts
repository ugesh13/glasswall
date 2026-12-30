import { conflict, forbidden, notFound } from "../api/errors";
import { DAY, SECOND } from "../clock";
import type { Tx } from "../db/types";
import { scrubPII } from "../scrub";
import type { SessionUser } from "./case-row";
import { runSweep, type SweepResult } from "./sweep";

export const assertAdmin = (user: SessionUser): void => {
  if (user.role !== "admin") throw forbidden();
};

/** Time only moves forward, or back to real time. Each advance runs the sweep in the same transaction. */
export async function advanceClock(tx: Tx, user: SessionUser, change: { days: number } | { reset: true }): Promise<SweepResult & { offsetSeconds: number }> {
  assertAdmin(user);
  const [row] = await tx.query<{ offset_seconds: number; demo_mode: boolean }>("select clock_offset_seconds as offset_seconds, demo_mode from app_settings where id = 1 for update");
  if (!row?.demo_mode) throw conflict("The time machine only works in demo mode.");
  const offset = "reset" in change ? 0 : Number(row.offset_seconds) + (change.days * DAY) / SECOND;
  await tx.query("update app_settings set clock_offset_seconds = $1 where id = 1", [offset]);
  return { offsetSeconds: offset, ...(await runSweep(tx, "everything")) };
}

export async function resetDemo(tx: Tx, user: SessionUser): Promise<{ cases: number }> {
  assertAdmin(user);
  return reloadDemo(tx);
}

/** The database refuses this unless demo mode is on. */
export async function reloadDemo(tx: Tx): Promise<{ cases: number }> {
  const [row] = await tx.query<{ n: number }>("select reload_demo_cases() as n");
  // The complaints that used up these limits are gone. Every other limit stays, the daily audit budget above all.
  await tx.query("delete from rate_limits where bucket like 'file:%' or bucket like 'file-call:%'");
  return { cases: row?.n ?? 0 };
}

const citizenCode = (id: string): string => `CIT-${id.slice(0, 4).toUpperCase()}`;

export interface IntegrityRow {
  id: string; kind: string; subjectType: string; subject: string; score: number; status: "open" | "dismissed" | "confirmed"; at: Date; count: number; refs: string[]; snippet: string;
}

/** People appear as a short pseudonym, and the evidence text is scrubbed even for the admin. */
export async function listIntegrity(tx: Tx, status?: string): Promise<IntegrityRow[]> {
  const rows = await tx.query<{ id: string; kind: string; subject_type: string; subject_id: string; score: number; status: IntegrityRow["status"]; created_at: Date; n: number; refs: string[] | null; snippet: string | null; dept: string | null }>(
    `select f.id, f.kind, f.subject_type, f.subject_id, f.score, f.status, f.created_at, jsonb_array_length(f.details -> 'complaintIds') as n, e.refs, e.snippet,
       (select code from departments d where f.subject_type = 'department' and d.id::text = f.subject_id) as dept
     from integrity_flags f left join lateral (
       select array_agg(c.ref_no order by c.filed_at) as refs, min(c.title) as snippet
       from complaints c where c.id in (select x::uuid from jsonb_array_elements_text(f.details -> 'complaintIds') x)) e on true
     where $1::text is null or f.status = $1 order by (f.status = 'open') desc, f.created_at desc limit 100`, [status ?? null],
  );
  return rows.map((r) => ({
    id: r.id, kind: r.kind, subjectType: r.subject_type, score: Number(r.score), status: r.status, at: r.created_at, count: Number(r.n), refs: (r.refs ?? []).slice(0, 3), snippet: scrubPII(r.snippet ?? ""),
    subject: r.subject_type === "citizen" ? citizenCode(r.subject_id) : r.subject_type === "department" ? (r.dept ?? "") : (r.refs?.[0] ?? ""),
  }));
}

/** The busiest person who was, rightly, left alone. Shown next to the flags so that a reader can see
 *  where the line is: many complaints in a day are fine, the same complaint many times is not. */
export async function nearMiss(tx: Tx): Promise<{ subject: string; count: number; categories: number; hours: number; refs: string[] } | null> {
  const [row] = await tx.query<{ citizen_id: string; n: number; categories: number; hours: number; refs: string[] }>(
    `select a.citizen_id, w.n, w.categories, w.hours, w.refs from complaints a cross join lateral (
       select count(*)::int as n, count(distinct b.category_id)::int as categories, array_agg(b.ref_no order by b.filed_at) as refs,
         ceil(extract(epoch from max(b.filed_at) - a.filed_at) / 3600)::int as hours
       from complaints b where b.citizen_id = a.citizen_id and b.filed_at between a.filed_at and a.filed_at + interval '24 hours') w
     where w.n >= 3 and not exists (select 1 from integrity_flags f where f.subject_type = 'citizen' and f.subject_id = a.citizen_id::text)
     order by w.categories desc, w.n desc, a.filed_at desc limit 1`,
  );
  return row ? { subject: citizenCode(row.citizen_id), count: row.n, categories: row.categories, hours: row.hours, refs: row.refs } : null;
}

export async function decideIntegrity(tx: Tx, user: SessionUser, id: string, status: "dismissed" | "confirmed"): Promise<{ status: string }> {
  assertAdmin(user);
  const [row] = await tx.query("update integrity_flags set status = $2 where id = $1 returning id", [id, status]);
  if (!row) throw notFound();
  return { status };
}
