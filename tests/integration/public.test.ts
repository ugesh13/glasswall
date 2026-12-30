import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assign, fileComplaint, handoff } from "@/lib/services/complaints";
import { submitClosure } from "@/lib/services/closures";
import { verifyClosure } from "@/lib/services/verify";
import { runSweep } from "@/lib/services/sweep";
import { advanceClock, listIntegrity, resetDemo } from "@/lib/services/admin";
import { latestMetrics, metricRuns, patterns, publicCase, publicComplaints, scoreboard, wall, weekly } from "@/lib/services/public";
import { now as clockNow } from "@/lib/clock";
import type { TestPg } from "./pg";
import { admin, asha, auditor, off014, penOfficer, ravi, SPECIFIC, startFixture, streetlight, travel } from "./fixture";

let pg: TestPg;
const SECRET = "Call me on 98765 43210 or write to asha.private@example.com";
const cases: Record<string, { id: string; refNo: string }> = {};

/** Five Roads cases, one in each public state, so every scoreboard number can be worked out by hand. */
beforeAll(async () => {
  pg = await startFixture();
  const topics = { proven: "lamp bridge", silent: "drain market", rejected: "signal school", waiting: "footpath temple", open: "pothole depot" };
  for (const [key, topic] of Object.entries(topics)) {
    cases[key] = await pg.db.asApp((tx) => fileComplaint(tx, key === "open" ? ravi : asha, { ...streetlight, title: `Problem ${topic}`, description: `${topic} ${topic} ${key}. ${SECRET}` }));
  }
  const close = async (key: string, remark: string) => {
    await pg.db.asApp((tx) => assign(tx, off014, cases[key]!.id, {}));
    return submitClosure(pg.db, off014, cases[key]!.id, { remark, evidenceType: "none" }, null, auditor("genuine"));
  };
  await close("silent", "Cleared the blocked drain at the market with two workers on 4 May. ");
  await travel(pg, 7 * 24 + 1); // everything else is now past its 120 h limit
  await pg.db.asApp((tx) => runSweep(tx, "everything"));
});
afterAll(() => pg.close());

describe("public read model", () => {
  it("counts the scoreboard exactly", async () => {
    const { rows, total } = await pg.db.asAnon((tx) => scoreboard(tx));
    const roads = rows.find((r) => r.code === "ROA")!;
    // 5 filed: 1 closed and expired (within its limit); 4 never closed and past 120 h, so level 1 (169 h = 141%).
    expect(roads).toMatchObject({ filed: 5, closed: 1, proven: 0, awaiting: 0, closed_unverified: 1, audit_supported: 1, still_open: 4, reopened_open: 0, sla_breached: 4, escalated: 4, sla_failures: 0, closures_submitted: 1, audit_flagged: 0 });
    expect(roads).toMatchObject({ provenPct: 0, closedUnprovenPct: 20, slaBreachPct: 80, closureVerificationRate: 0, rejectedPct: 0 });
    expect(rows.find((r) => r.code === "PEN")).toMatchObject({ filed: 0, provenPct: null });
    expect(total).toMatchObject({ filed: 5, slaBreachPct: 80 });
  });

  it("counts proof and rejection once citizens answer", async () => {
    const [sup] = await pg.ops("select id from profiles where pseudonym = 'SUP-02'");
    const supervisor = { id: String(sup!.id), role: "supervisor" as const, departmentId: streetlight.departmentId };
    for (const [key, remark] of [["proven", SPECIFIC], ["rejected", "Signal timer reset near the school on 9 May, checked at 08:15."], ["waiting", "Relaid eleven slabs of the temple footpath on 10 May."]] as const) {
      await pg.db.asApp((tx) => handoff(tx, supervisor, cases[key]!.id, { toOfficerId: off014.id, reason: "Please finish this today" }));
      await submitClosure(pg.db, off014, cases[key]!.id, { remark, evidenceType: "none" }, null, auditor("genuine"));
    }
    await pg.db.asApp((tx) => verifyClosure(tx, asha, cases.proven!.id, { decision: "confirm" }, null));
    await pg.db.asApp((tx) => verifyClosure(tx, asha, cases.rejected!.id, { decision: "reject", reasonCode: "NOT_FIXED", comment: SECRET }, null));
    const { total } = await pg.db.asAnon((tx) => scoreboard(tx));
    expect(total).toMatchObject({ filed: 5, closed: 4, proven: 1, awaiting: 1, closed_unverified: 1, reopened_open: 1, still_open: 1, closures_submitted: 4, citizen_rejected: 1, provenPct: 20, closedUnprovenPct: 40, rejectedPct: 25, closureVerificationRate: 25 });
    expect(total.proven + total.awaiting + total.closed_unverified + total.reopened_open + total.still_open).toBe(total.filed);
  });

  it("filters by filing date", async () => {
    expect((await pg.db.asAnon((tx) => scoreboard(tx, { from: "2099-01-01" }))).total.filed).toBe(0);
    expect((await pg.db.asAnon((tx) => scoreboard(tx, { from: "2020-01-01", to: "2099-01-01" }))).total.filed).toBe(5);
    expect((await pg.db.asAnon((tx) => weekly(tx, "ROA"))).reduce((n, w) => n + w.filed, 0)).toBe(5);
  });

  it("cuts days and weeks in India, where the dates on the page come from", async () => {
    const [old] = await pg.ops("select filed_at from complaints where id = $1", [cases.open!.id]);
    const filed = async (iso: string, day: string) => {
      await pg.ops("update complaints set filed_at = $2 where id = $1", [cases.open!.id, iso]);
      return (await pg.db.asAnon((tx) => scoreboard(tx, { from: day, to: day }))).total.filed;
    };
    expect(await filed("2026-03-10T20:00:00Z", "2026-03-11"), "01:30 on 11 March in India").toBe(1);
    expect(await filed("2026-03-10T20:00:00Z", "2026-03-10")).toBe(0);
    expect(await filed("2026-03-11T18:29:00Z", "2026-03-11"), "23:59 on 11 March in India").toBe(1);
    expect(await filed("2026-03-11T18:31:00Z", "2026-03-11")).toBe(0);
    await filed("2026-03-15T20:00:00Z", "2026-03-16"); // 01:30 on a Monday
    expect((await pg.db.asAnon((tx) => weekly(tx, "ROA")))[0]!.week_start.toISOString()).toBe("2026-03-15T18:30:00.000Z");
    await pg.ops("update complaints set filed_at = $2 where id = $1", [cases.open!.id, old!.filed_at]);
  });

  it("never lets private text, names or ids out", async () => {
    const dump = JSON.stringify(await pg.db.asAnon(async (tx) => {
      const now = await clockNow(tx);
      return [await publicComplaints(tx, now, { offset: 0, limit: 50 }), await Promise.all(Object.values(cases).map((c) => publicCase(tx, now, c.refNo))), await scoreboard(tx), await patterns(tx), await wall(tx, 5),
        await tx.query("select * from v_public_complaints"), await tx.query("select * from v_public_timeline"), await tx.query("select * from v_public_custody"), await tx.query("select * from v_public_patterns")];
    }));
    for (const secret of ["98765", "43210", "asha.private", "Testwal", "lamp bridge", "Please finish", asha.id, off014.id, "Relaid"]) expect(dump).not.toContain(secret);
    expect(dump).toContain("OFF-014");
  });

  it("gives one wall tile per case, in the right state", async () => {
    const tiles = await pg.db.asAnon((tx) => wall(tx, 5));
    expect(Object.fromEntries(tiles.map((t) => [t.refNo, t.state]))).toEqual({
      [cases.proven!.refNo]: "proven", [cases.silent!.refNo]: "unproven", [cases.waiting!.refNo]: "unproven", [cases.rejected!.refNo]: "rejected", [cases.open!.refNo]: "open",
    });
  });

  it("shows the difficult closures as their own run, and never as the result of the held-out test", async () => {
    const store = (split: string, results: object) => pg.ops("insert into eval_runs (model, prompt_version, dataset_version, split, results, run_at) values ('m', 'v2', 'd', $1, $2::jsonb, now())", [split, JSON.stringify(results)]);
    await store("test", { a: "held out" });
    await store("stress", { a: "difficult" }); // stored later, so a view that takes the newest run would show it
    await expect(store("other", {})).rejects.toThrow(/eval_runs_split_check/);
    const [latest, all] = await pg.db.asAnon(async (tx) => [await latestMetrics(tx), await metricRuns(tx)] as const);
    expect(latest?.results).toEqual({ a: "held out" });
    expect(all.map((r) => [r.split, r.results])).toEqual([["test", { a: "held out" }], ["stress", { a: "difficult" }]]);
  });
});

describe("admin", () => {
  it("moves time forward and runs the sweep in the same step", async () => {
    await expect(pg.db.asApp((tx) => advanceClock(tx, penOfficer, { days: 1 }))).rejects.toMatchObject({ status: 403 });
    const r = await pg.db.asApp((tx) => advanceClock(tx, admin, { days: 15 }));
    expect(r.escalations).toBeGreaterThan(0);
    expect(r.expired).toBe(1);
  });

  it("flags a flood of the same complaint, without naming the citizen", async () => {
    for (let i = 0; i < 5; i++) await pg.db.asApp((tx) => fileComplaint(tx, ravi, { ...streetlight, fileAnyway: true }));
    await pg.db.asApp((tx) => runSweep(tx, "everything"));
    const flags = await pg.db.asApp((tx) => listIntegrity(tx, "open"));
    expect(flags.map((f) => f.kind)).toContain("DUPLICATE_FLOOD");
    expect(JSON.stringify(flags)).not.toContain("Testwal");
    const before = flags.length;
    await pg.db.asApp((tx) => runSweep(tx, "everything"));
    expect(await pg.db.asApp((tx) => listIntegrity(tx, "open"))).toHaveLength(before);
  });

  it("reloads the snapshot, shifted to now, with proven cases still proven", async () => {
    await pg.ops("insert into seed.meta (reference_at, dataset_version) values (now() - interval '10 days', 'test')");
    for (const t of ["complaints", "handoffs", "closures", "closure_audits", "audit_overrides", "citizen_verifications", "escalations"]) {
      const [c] = await pg.ops("select string_agg(quote_ident(column_name), ', ') as names from information_schema.columns where table_schema = 'seed' and table_name = $1", [t]);
      await pg.ops(`insert into seed.${t} (${c!.names}) select ${c!.names} from public.${t}`);
    }
    // Backwards on purpose: rows arrive in any order, and events of one moment must still replay in their real order.
    await pg.ops("insert into seed.complaint_events select complaint_id, event_type, actor_id, actor_role, payload, created_at, id from public.complaint_events order by id desc");
    const story = "select complaint_id, array_agg(event_type order by created_at, id) as events from complaint_events group by 1 order by 1";
    const told = await pg.ops(story);
    const [before] = await pg.ops("select count(*)::int as n, count(*) filter (where status = 'resolved_confirmed')::int as proven from seed.complaints");
    await pg.ops("insert into rate_limits (bucket, hits) values ('file:asha:net', 5), ('file-call:0123', 5), ('file-try:asha:net', 9), ('audit:2001-01-01', 300) on conflict (bucket) do nothing");
    expect(await pg.db.asApp((tx) => resetDemo(tx, admin))).toEqual({ cases: before!.n });
    expect(await pg.ops("select bucket from rate_limits where bucket ~ '^(file|audit:2001)' order by 1")).toEqual([{ bucket: "audit:2001-01-01" }, { bucket: "file-try:asha:net" }]);
    const [after] = await pg.ops("select count(*)::int as n, count(*) filter (where status = 'resolved_confirmed')::int as proven from complaints");
    expect(after).toEqual(before);
    expect(await pg.ops(story)).toEqual(told);
    expect(await pg.ops("select clock_offset_seconds::int as o from app_settings")).toEqual([{ o: 0 }]);
    const [shift] = await pg.ops("select round(extract(epoch from c.filed_at - s.filed_at) / 86400)::int as days from complaints c join seed.complaints s using (id) limit 1");
    expect(shift).toEqual({ days: 10 });
  });

  it("a reset never locks visitors out: pages can be read while it runs", async () => {
    const locks = await pg.db.asApp(async (tx) => {
      await resetDemo(tx, admin);
      return tx.query<{ name: string }>("select distinct relation::regclass::text as name from pg_locks where mode = 'AccessExclusiveLock' and relation is not null");
    });
    expect(locks).toEqual([]);
  });

  it("the timeline is still append-only after a reset", async () => {
    await expect(pg.ops("delete from complaint_events")).rejects.toThrow(/append-only/);
  });
});
