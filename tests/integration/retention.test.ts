import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assign, fileComplaint } from "@/lib/services/complaints";
import { submitClosure } from "@/lib/services/closures";
import { verifyClosure } from "@/lib/services/verify";
import { asha, auditor, off014, ravi, SPECIFIC, startFixture, streetlight } from "./fixture";
import type { TestPg } from "./pg";

let pg: TestPg;
let old: { id: string }, recent: { id: string }, generated: { id: string };
const count = async (sql: string, params: unknown[] = []) => Number((await pg.ops(`select count(*) as n from ${sql}`, params))[0]!.n);
const purge = async (days: number) => (await pg.ops("select cases, consents from purge_visitor_data($1)", [days]))[0];

beforeAll(async () => {
  pg = await startFixture();
  const file = (topic: string) => pg.db.asApp((tx) => fileComplaint(tx, ravi, { ...streetlight, title: `Problem ${topic}`, description: `${topic} ${topic} ${topic} is broken since Monday.` }));
  old = await pg.db.asApp((tx) => fileComplaint(tx, asha, streetlight));
  await pg.db.asApp((tx) => assign(tx, off014, old.id, {}));
  await submitClosure(pg.db, off014, old.id, { remark: SPECIFIC, evidenceType: "none" }, null, auditor("genuine"));
  await pg.db.asApp((tx) => verifyClosure(tx, asha, old.id, { decision: "confirm" }, null));
  [recent, generated] = [await file("culvert"), await file("signpost")];
  await pg.ops("update complaints set source = 'generator' where id = $1", [generated.id]);
  await pg.ops("update complaints set filed_at = filed_at - interval '40 days' where id in ($1, $2)", [old.id, generated.id]);
  await pg.ops("insert into integrity_flags (kind, subject_type, subject_id, score, details) values ('SELF_CONFIRM', 'complaint', $1, 1, jsonb_build_object('complaintIds', jsonb_build_array($1::text)))", [old.id]);
});
afterAll(() => pg.close());

describe("retention", () => {
  it("removes an old visitor case with everything attached to it, and nothing else", async () => {
    expect(await count("complaint_events where complaint_id = $1", [old.id])).toBeGreaterThan(3);
    expect(await purge(30)).toEqual({ cases: 1, consents: 0 });
    for (const table of ["complaint_events", "handoffs", "closures", "citizen_verifications"]) expect(await count(`${table} where complaint_id = $1`, [old.id]), table).toBe(0);
    expect(await count("integrity_flags")).toBe(0);
    expect((await pg.ops("select id from complaints")).map((r) => r.id).sort()).toEqual([recent.id, generated.id].sort());
  });

  it("leaves the timeline append-only afterwards", async () => {
    await expect(pg.ops("delete from complaint_events where complaint_id = $1", [recent.id])).rejects.toThrow(/append-only/);
  });

  it("cannot be run by the website, and refuses a bad number", async () => {
    await expect(pg.db.asApp((tx) => tx.query("select * from purge_visitor_data(0)"))).rejects.toThrow(/permission denied/);
    await expect(purge(-1)).rejects.toThrow(/0 or more/);
  });
});
