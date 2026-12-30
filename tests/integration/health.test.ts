import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Tx } from "@/lib/db/types";
import { advanceClock, resetDemo } from "@/lib/services/admin";
import { health, onTimer, resetDue } from "@/lib/services/health";
import { runSweep } from "@/lib/services/sweep";
import type { TestPg } from "./pg";
import { admin, startFixture } from "./fixture";

let pg: TestPg;
beforeAll(async () => {
  pg = await startFixture();
  await pg.ops("insert into seed.meta (reference_at, dataset_version) values (now(), 'test')");
});
afterAll(() => pg.close());
beforeEach(async () => { await pg.ops("update app_settings set clock_offset_seconds = 0, last_sweep_at = null"); });

const check = () => pg.db.asApp((tx) => health(tx));
/** Runs the work and returns the statements it sent, in order. */
async function statements(work: (tx: Tx) => Promise<unknown>): Promise<string[]> {
  const sent: string[] = [];
  await pg.db.asApp((tx) => work({ query: (sql, params) => { sent.push(sql.trim()); return tx.query(sql, params); } }));
  return sent;
}

describe("what /api/health can say", () => {
  it("knows when the last full check ran, and warns when the timer has stopped", async () => {
    expect(await check()).toMatchObject({ lastSweepAt: null, warnings: expect.arrayContaining(["The deadline check has not run in the last 75 minutes."]) });
    await pg.db.asApp((tx) => runSweep(tx, "deadlines"));
    expect((await check()).lastSweepAt, "an officer who opens the queue is not the timer").toBeNull();
    await pg.db.asApp((tx) => runSweep(tx, "everything"));
    const now = await check();
    expect(now.lastSweepAt).toMatch(/^20\d\d-\d\d-\d\dT.*Z$/);
    expect(now.warnings.join()).not.toContain("deadline check");
    await pg.ops("update app_settings set last_sweep_at = now() - interval '80 minutes'");
    expect((await check()).warnings).toContain("The deadline check has not run in the last 75 minutes.");
  });

  it("reports the real time of the check, also when the demo clock was moved", async () => {
    await pg.db.asApp((tx) => advanceClock(tx, admin, { days: 4 }));
    const [row] = await pg.ops("select abs(extract(epoch from now() - last_sweep_at)) < 60 as fresh from app_settings");
    expect(row).toEqual({ fresh: true });
  });

  it("warns about a demo that somebody left in a strange state", async () => {
    expect(await check()).toMatchObject({ cases: 0, clockAheadHours: 0, warnings: expect.arrayContaining(["The demo has fewer than 100 cases."]) });
    await pg.ops("update app_settings set clock_offset_seconds = $1", [3 * 86_400]);
    expect((await check()).warnings.join()).not.toContain("clock");
    await pg.ops("update app_settings set clock_offset_seconds = $1", [3 * 86_400 + 60]);
    expect(await check()).toMatchObject({ clockAheadHours: 72, warnings: expect.arrayContaining(["The demo clock is more than 3 days ahead of real time."]) });
  });
});

describe("the timer", () => {
  it("resets the demo only when the setting is on, and only once in a night (02:00 to 02:29 in India)", () => {
    const at = (iso: string) => resetDue(Date.parse(iso));
    expect(at("2026-12-31T20:30:00Z")).toBe(true);
    expect(at("2026-12-31T20:59:59Z")).toBe(true);
    expect(at("2026-12-31T20:29:59Z")).toBe(false);
    expect(at("2026-12-31T21:00:00Z")).toBe(false);
    expect(at("2026-12-31T08:40:00Z")).toBe(false);
  });

  it("does the check, and leaves the demo alone by default", async () => {
    await pg.ops("update app_settings set clock_offset_seconds = 864000");
    const night = Date.parse("2026-12-31T20:31:00Z");
    expect(await pg.db.asApp((tx) => onTimer(tx, { dailyReset: false }, night))).toMatchObject({ reset: false, warnings: expect.arrayContaining(["The demo clock is more than 3 days ahead of real time."]) });
    expect(await pg.db.asApp((tx) => onTimer(tx, { dailyReset: true }, night + 3_600_000))).toMatchObject({ reset: false });
    expect(await pg.db.asApp((tx) => onTimer(tx, { dailyReset: true }, night))).toMatchObject({ reset: true, patternFlags: expect.any(Number) });
    expect(await pg.ops("select clock_offset_seconds::int as o from app_settings")).toEqual([{ o: 0 }]);
  });
});

describe("two things at the same moment", () => {
  // Two real connections showed both faults on 31 Dec (docs/BUGS-31DEC.md). This database has only one, so the order is tested.
  it("a full check locks the settings row before it reads or writes anything else", async () => {
    expect((await statements((tx) => runSweep(tx, "everything")))[0]).toMatch(/^update app_settings set last_sweep_at/);
    expect((await statements((tx) => runSweep(tx, "deadlines"))).join()).not.toContain("app_settings set");
  });

  it("moving the clock locks the row before it reads the old time, so no day gets lost", async () => {
    expect((await statements((tx) => advanceClock(tx, admin, { days: 1 })))[0]).toMatch(/from app_settings where id = 1 for update$/);
  });

  it("a reset waits for running actions instead of blocking them half way, and pages can still be read", async () => {
    const locks = await pg.db.asApp(async (tx) => {
      await resetDemo(tx, admin);
      return tx.query<{ name: string }>("select distinct relation::regclass::text as name from pg_locks where mode = 'ExclusiveLock' and relation is not null order by 1");
    });
    expect(locks.map((l) => l.name)).toEqual(["complaints", "phone_intakes"]);
    const [f] = await pg.ops("select prosrc from pg_proc where proname = 'reset_demo_cases'");
    expect(String(f!.prosrc).indexOf("lock table phone_intakes, complaints")).toBeLessThan(String(f!.prosrc).indexOf("alter table complaint_events"));
  });
});
