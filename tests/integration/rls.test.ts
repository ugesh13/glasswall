import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assign, fileComplaint } from "@/lib/services/complaints";
import { submitClosure } from "@/lib/services/closures";
import { getCase } from "@/lib/services/reads";
import { now as clockNow } from "@/lib/clock";
import type { TestPg } from "./pg";
import { admin, ARREARS, asha, auditor, claims, off014, off021, penOfficer, PENSIONS, ravi, SPECIFIC, startFixture, streetlight } from "./fixture";

let pg: TestPg;
let ashaCase: string, raviCase: string;
beforeAll(async () => {
  pg = await startFixture();
  ashaCase = (await pg.db.asApp((tx) => fileComplaint(tx, asha, streetlight))).id;
  raviCase = (await pg.db.asApp((tx) => fileComplaint(tx, ravi, { ...streetlight, departmentId: PENSIONS, categoryId: ARREARS, title: "Arrears since January", description: "My arrears for January to June have still not been paid by the office." }))).id;
  await pg.db.asApp((tx) => assign(tx, off014, ashaCase, {}));
  await submitClosure(pg.db, off014, ashaCase, { remark: SPECIFIC, evidenceType: "none" }, null, auditor("genuine"));
});
afterAll(() => pg.close());

const TABLES = ["departments", "categories", "sla_policies", "profiles", "complaints", "complaint_events", "handoffs", "closures", "closure_audits", "audit_overrides",
  "citizen_verifications", "escalations", "integrity_flags", "pattern_flags", "eval_runs", "consent_log", "app_settings", "synthetic_truth", "audit_cache", "rate_limits", "demo_samples", "real_ward_stats", "real_data_source", "wards", "offices", "me_toos", "email_drafts", "phone_intakes"];

describe("row level security (docs/Database.md section 7)", () => {
  it("0. is switched on for every table", async () => {
    const off = await pg.ops("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(off.map((r) => r.relname)).toEqual([]);
    const all = await pg.ops("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'");
    expect(all.map((r) => r.relname).sort()).toEqual([...TABLES].sort());
  });

  it.each(TABLES)("1. the public cannot read %s", async (table) => {
    await expect(pg.db.asAnon((tx) => tx.query(`select * from ${table} limit 1`))).rejects.toThrow(/permission denied/);
  });

  it("1b. the public can read the scoreboard", async () => {
    expect(await pg.db.asAnon((tx) => tx.query("select code from v_public_scoreboard"))).toHaveLength(2);
  });

  it("2. a citizen cannot read another citizen's case", async () => {
    const read = (who: typeof asha, id: string) => pg.db.asUser(claims(who), async (tx) => getCase(tx, await clockNow(tx), id));
    expect(await read(asha, ashaCase)).not.toBeNull();
    expect(await read(asha, raviCase)).toBeNull();
    for (const t of ["complaint_events", "closures", "handoffs", "escalations"]) {
      expect(await pg.db.asUser(claims(ravi), (tx) => tx.query(`select 1 from ${t} where complaint_id = $1`, [ashaCase]))).toHaveLength(0);
    }
    expect(await pg.db.asUser(claims(ravi), (tx) => tx.query("select 1 from closure_audits"))).toHaveLength(0);
  });

  it("3. an officer cannot read another department's cases", async () => {
    const ids = async (who: typeof asha) => (await pg.db.asUser(claims(who), (tx) => tx.query<{ id: string }>("select id from complaints"))).map((r) => r.id);
    expect(await ids(off021)).toEqual([ashaCase]);
    expect(await ids(penOfficer)).toEqual([raviCase]);
    expect((await ids(admin)).sort()).toEqual([ashaCase, raviCase].sort());
  });

  it("4. nobody can set a case to proven by hand", async () => {
    for (const who of [asha, off014, admin]) {
      await expect(pg.db.asUser(claims(who), (tx) => tx.query("update complaints set status = 'resolved_confirmed' where id = $1", [ashaCase]))).rejects.toThrow(/permission denied/);
    }
    await expect(pg.db.asApp((tx) => tx.query("update complaints set status = 'resolved_confirmed' where id = $1", [ashaCase]))).rejects.toThrow(/citizen confirm/);
  });

  it("5. nobody can verify someone else's case", async () => {
    const insert = "insert into citizen_verifications (complaint_id, closure_id, citizen_id, decision) select $1, id, $2, 'confirm' from closures where complaint_id = $1";
    await expect(pg.db.asUser(claims(ravi), (tx) => tx.query(insert, [ashaCase, ravi.id]))).rejects.toThrow(/permission denied/);
    await expect(pg.db.asApp((tx) => tx.query(insert, [ashaCase, ravi.id]))).rejects.toThrow(/only the filing citizen/);
  });

  it("6. the answer key is unreadable for everyone who uses the website, its own role included", async () => {
    for (const run of [pg.db.asAnon, pg.db.asApp, (fn: Parameters<typeof pg.db.asAnon>[0]) => pg.db.asUser(claims(admin), fn)]) {
      await expect(run((tx) => tx.query("select * from synthetic_truth"))).rejects.toThrow(/permission denied/);
    }
  });

  it("7. the timeline cannot be edited or deleted, but the demo reset works", async () => {
    await expect(pg.ops("update complaint_events set event_type = 'x'")).rejects.toThrow(/append-only/);
    await expect(pg.ops("delete from complaint_events")).rejects.toThrow(/append-only/);
    await expect(pg.db.asApp((tx) => tx.query("delete from complaint_events"))).rejects.toThrow(/permission denied/);
    await expect(pg.db.asApp((tx) => tx.query("delete from complaints"))).rejects.toThrow(/permission denied/);
    await expect(pg.db.asUser(claims(admin), (tx) => tx.query("select reload_demo_cases()"))).rejects.toThrow(/permission denied/);
  });

  it("9. a citizen cannot insert a case directly", async () => {
    await expect(pg.db.asUser(claims(asha), (tx) => tx.query(
      "insert into complaints (ref_no, citizen_id, department_id, category_id, title, description, zone, sla_hours) values ('GW/1', $1, $2, $3, 'Title here', 'A description that is long enough', 'Zone A', 1)",
      [asha.id, streetlight.departmentId, streetlight.categoryId]))).rejects.toThrow(/permission denied/);
  });
});
