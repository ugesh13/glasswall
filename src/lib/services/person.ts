import type { Tx } from "../db/types";
import type { SessionUser } from "./case-row";

/** Run with asUser: Row Level Security limits every row to the person who asks. */
export async function exportPerson(tx: Tx): Promise<Record<string, unknown>> {
  const [profile] = await tx.query("select id, role, display_name, created_at from profiles where id = (select auth.uid())");
  const complaints = await tx.query(
    `select c.ref_no, d.name as department, c.title, c.description, c.locality_text as place, c.ward_code, c.channel, c.zone, c.priority, c.status, c.filed_at, c.closed_at, c.proven_at,
       (select jsonb_agg(jsonb_build_object('type', e.event_type, 'at', e.created_at, 'details', e.payload) order by e.id) from complaint_events e where e.complaint_id = c.id and e.actor_id = (select auth.uid())) as my_actions
     from complaints c join departments d on d.id = c.department_id where c.citizen_id = (select auth.uid()) order by c.filed_at desc`,
  );
  const answers = await tx.query("select c.ref_no, v.decision, v.reason_code, v.comment, v.created_at from citizen_verifications v join complaints c on c.id = v.complaint_id where v.citizen_id = (select auth.uid()) order by v.created_at");
  const joined = await tx.query("select ref_no, created_at from me_toos where citizen_id = (select auth.uid()) order by created_at");
  const consent = await tx.query("select document, version, accepted_at from consent_log where profile_id = (select auth.uid()) order by accepted_at");
  return { note: "Workflow demo: synthetic cases and people. This is everything stored about this demo person.", profile: profile ?? null, complaints, joined, answers, consent };
}

/** Removes the words, keeps the dates. See migration 0007 for why. */
export async function erasePerson(tx: Tx, user: SessionUser): Promise<{ complaints: number }> {
  const [row] = await tx.query<{ n: number }>("select erase_person($1) as n", [user.id]);
  return { complaints: row?.n ?? 0 };
}
