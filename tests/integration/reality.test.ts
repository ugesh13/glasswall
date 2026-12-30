import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { realityCheck } from "@/lib/services/reality";
import { asha, claims, startFixture } from "./fixture";
import type { TestPg } from "./pg";

let pg: TestPg;
beforeAll(async () => { pg = await startFixture(); });
afterAll(() => pg.close());

describe("the Bengaluru reality check", () => {
  it("is empty, not invented, while nothing is loaded", async () => {
    expect(await pg.db.asAnon((tx) => realityCheck(tx))).toBeNull();
  });

  it("gives sums to the public and hides the share of ratings where few people rated", async () => {
    await pg.ops("insert into real_ward_stats (ward, category, year, filed, closed, rated, one_star, reopened) values ('Ward A','Electrical',2025,100,90,40,10,2), ('Ward B','Roads',2024,50,40,5,5,0)");
    await pg.ops("insert into real_data_source values (1,'Test source','https://example.org/page','https://example.org/file','ODbL 1.0','https://example.org/licence','abc','2026-12-30','2024-01-01','2025-12-31',152,2)");
    const real = await pg.db.asAnon((tx) => realityCheck(tx));
    expect(real?.totals).toEqual({ filed: 150, closed: 130, rated: 45, one_star: 15, reopened: 2 });
    expect(real?.years.map((y) => [y.name, y.filed, y.one_star])).toEqual([["2024", 50, null], ["2025", 100, 10]]);
    expect(real?.wards.map((w) => w.name)).toEqual(["Ward A", "Ward B"]);
    expect([real?.wardCount, real?.categoryCount]).toEqual([2, 2]);
  });

  it("keeps the tables themselves closed to visitors and signed-in people", async () => {
    for (const table of ["real_ward_stats", "real_data_source"]) {
      await expect(pg.db.asAnon((tx) => tx.query(`select * from ${table}`)), table).rejects.toThrow(/permission denied/);
      await expect(pg.db.asUser(claims(asha), (tx) => tx.query(`select * from ${table}`)), table).rejects.toThrow(/permission denied/);
    }
  });
});
