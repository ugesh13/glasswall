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
  const [row] = await tx.query<{ offset_seconds: number; demo_mode: boolean }>("select clock_offset_seconds as offset_seconds, demo_mode from app_settings where id = 1");
  if (!row?.demo_mode) throw conflict("The time machine only works in demo mode.");
  const offset = "reset" in change ? 0 : Number(row.offset_seconds) + (change.days * DAY) / SECOND;
  await tx.query("update app_settings set clock_offset_seconds = $1 where id = 1", [offset]);
  return { offsetSeconds: offset, ...(await runSweep(tx, "everything")) };
}

export async function resetDemo(tx: Tx, user: SessionUser): Promise<{ cases: number }> {
  assertAdmin(user);
  const [row] = await tx.query<{ n: number }>("select reload_demo_cases() as n");
  return { cases: row?.n ?? 0 };
}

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
    subject: r.subject_type === "citizen" ? `CIT-${r.subject_id.slice(0, 4).toUpperCase()}` : r.subject_type === "department" ? (r.dept ?? "") : (r.refs?.[0] ?? ""),
  }));
}

export async function decideIntegrity(tx: Tx, user: SessionUser, id: string, status: "dismissed" | "confirmed"): Promise<{ status: string }> {
  assertAdmin(user);
  const [row] = await tx.query("update integrity_flags set status = $2 where id = $1 returning id", [id, status]);
  if (!row) throw notFound();
  return { status };
}
