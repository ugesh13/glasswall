import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { auditsToday, takeAudit } from "@/lib/services/audit-budget";
import { type AuditorDeps, submitClosure } from "@/lib/services/closures";
import { assign, fileComplaint } from "@/lib/services/complaints";
import { resetDemo } from "@/lib/services/admin";
import { runSweep } from "@/lib/services/sweep";
import type { TestPg } from "./pg";
import { admin, asha, auditor, off014, SPECIFIC, startFixture, streetlight } from "./fixture";

let pg: TestPg;
beforeAll(async () => { pg = await startFixture(); });
afterAll(() => pg.close());
beforeEach(async () => { await pg.ops("delete from rate_limits"); });

const words = ["lantern bridge corner", "market canal steps", "school wall junction", "temple tank road", "bus depot lane", "river ghat path", "park gate circle", "clinic side alley", "library front turn", "station rear yard", "quarry hill bend", "granary back street"];
let n = 0;
async function openCase(): Promise<string> {
  const w = words[n++ % words.length]!;
  const { id } = await pg.db.asApp((tx) => fileComplaint(tx, asha, { ...streetlight, title: `Dead lamp at ${w} ${n}`, description: `${w} ${w} is without any light since ${n} days, pole ${n}${n} never glows, please act soon ${w}.` }));
  await pg.db.asApp((tx) => assign(tx, off014, id, {}));
  return id;
}
const close = async (deps: Partial<AuditorDeps>, device: string | null = "browser-a") => {
  const id = await openCase();
  return { id, ...(await submitClosure(pg.db, off014, id, { remark: `${SPECIFIC} Budget note ${id}.`, evidenceType: "none" }, device, { ...auditor("genuine"), ...deps })) };
};
const today = async () => (await pg.ops("select to_char(now() at time zone 'utc', 'YYYY-MM-DD') as d"))[0]!.d as string;
const hits = async () => Object.fromEntries((await pg.ops("select bucket, hits from rate_limits where bucket like 'audit%'")).map((r) => [String(r.bucket).split(":")[0], r.hits]));
const saved = async (id: string) => (await pg.ops("select a.verdict, a.rationale, c2.status from closure_audits a join closures c on c.id = a.closure_id join complaints c2 on c2.id = c.complaint_id where c2.id = $1", [id]))[0];

describe("the audit budget of one day", () => {
  it("counts an answered audit for the day, the network and the browser", async () => {
    await close({});
    expect(await hits()).toEqual({ audit: 1, "audit-net": 1, "audit-own": 1 });
    expect(await pg.db.asApp((tx) => auditsToday(tx))).toBe(1);
  });

  it("says why nothing was audited when the day is used up, keeps the case unproven and asks no model", async () => {
    await pg.ops("insert into rate_limits (bucket, hits) values ('audit:' || $1::text, 500)", [await today()]);
    const calls: unknown[] = [];
    const r = await close({ ...auditor("genuine", calls), dailyCap: 500 });
    expect(r).toMatchObject({ status: "closure_submitted", audit: { verdict: "unavailable", score: null, source: "none" } });
    expect(r.audit.rationale).toBe("Audit capacity for today is used. It resets at 05:30 IST. This case stays unproven, and was not approved.");
    expect(calls).toHaveLength(0);
    // The officer page reads this text from the stored audit.
    expect(await saved(r.id)).toEqual({ verdict: "unavailable", rationale: r.audit.rationale, status: "closure_submitted" });
  });

  it("does not let one browser or one network use the whole day", async () => {
    const cap = { dailyCap: 25 }; // 3 for a browser, 10 for a network
    for (let i = 0; i < 3; i++) expect((await close(cap)).audit.verdict).toBe("genuine");
    const own = await close(cap);
    expect(own.audit).toMatchObject({ verdict: "unavailable", rationale: expect.stringContaining("This browser has used its share") });
    expect((await close(cap, "browser-b")).audit.verdict).toBe("genuine");
    await pg.ops("update rate_limits set hits = 10 where bucket like 'audit-net:%'");
    expect((await close(cap, "browser-c")).audit.rationale).toContain("This network has used its share");
    expect((await close({ ...cap, network: "another-network" }, "browser-c")).audit.verdict).toBe("genuine");
  });

  it("keeps the last audits of the day for people who had few", async () => {
    await pg.ops("insert into rate_limits (bucket, hits) values ('audit:' || $1::text, 400), ('audit-own:' || $1::text || ':busy', 30)", [await today()]);
    expect((await close({ dailyCap: 500 }, "busy")).audit.rationale).toContain("kept for new visitors");
    expect((await close({ dailyCap: 500 }, "new")).audit.verdict).toBe("genuine");
  });

  it("starts again with the day of the provider, at 00:00 UTC", async () => {
    await pg.ops("insert into rate_limits (bucket, hits) values ('audit:2020-01-01', 500)");
    expect((await close({ dailyCap: 500 })).audit.verdict).toBe("genuine");
  });

  it("treats \"the free amount is used up\" from Cloudflare like its own limit, and counts nothing", async () => {
    const r = await close({ ask: async () => "spent" });
    expect(r).toMatchObject({ status: "closure_submitted", audit: { verdict: "unavailable", rationale: expect.stringContaining("Audit capacity for today is used.") } });
    expect(await hits()).toEqual({ audit: 0, "audit-net": 0, "audit-own": 0 });
  });

  it("answers from the fixed checks and the saved audits even with no budget left", async () => {
    const id = await openCase();
    const again = async (remark: string) => {
      const { audit } = await submitClosure(pg.db, off014, id, { remark, evidenceType: "none" }, "x", { ...auditor("suspect"), dailyCap: 500 });
      await pg.ops("delete from closures where complaint_id = $1", [id]);
      await pg.ops("update complaints set status = 'in_progress' where id = $1", [id]);
      return [audit.verdict, audit.source];
    };
    expect(await again(`${SPECIFIC} Saved.`)).toEqual(["suspect", "model"]);
    await pg.ops("update rate_limits set hits = 500 where bucket like 'audit:%'");
    expect(await again(`${SPECIFIC} Saved.`)).toEqual(["suspect", "cache"]);
    await submitClosure(pg.db, off014, await openCase(), { remark: "Action taken. Case closed.", evidenceType: "none" }, "x", { ...auditor("genuine"), dailyCap: 500 });
    expect(await again("Action taken. Case closed.")).toEqual(["invalid", "precheck"]);
    expect(await again(`${SPECIFIC} Not saved.`)).toEqual(["unavailable", "none"]);
  });

  it("cannot be refilled by resetting the demo, and old counters are cleaned up", async () => {
    await pg.db.asApp((tx) => takeAudit(tx, { network: "n", browser: "b" }, 500));
    await pg.ops("insert into seed.meta (reference_at, dataset_version) values (now(), 'test')");
    expect(await pg.db.asApp((tx) => resetDemo(tx, admin))).toEqual({ cases: 0 });
    expect(await pg.db.asApp((tx) => auditsToday(tx))).toBe(1);
    await pg.ops("update rate_limits set window_start = now() - interval '3 days'");
    await pg.db.asApp((tx) => runSweep(tx, "everything"));
    expect(await hits()).toEqual({});
  });
});
