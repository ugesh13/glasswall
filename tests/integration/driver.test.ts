/** The website uses postgres.js and the other tests use PGlite. This proves both encode values the same
 *  way. The live half runs only on a machine that has the database URL (it touches no tables). */
import { existsSync, readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { openSql, postgresDb } from "@/lib/db/postgres";
import type { Db } from "@/lib/db/types";
import { startPg } from "./pg";

const env = existsSync(".env.local") ? Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")])) : {};
const closers: (() => Promise<unknown>)[] = [];
afterAll(() => Promise.all(closers.map((c) => c())));

const drivers: [string, () => Promise<Db>][] = [["PGlite", async () => { const pg = await startPg(); closers.push(pg.close); return pg.db; }]];
if (env.DATABASE_URL) {
  drivers.push(["postgres.js on the real database", async () => {
    const sql = openSql(`${env.DATABASE_URL}?sslmode=require`);
    closers.push(() => sql.end());
    return postgresDb(sql);
  }]);
}

describe.each(drivers)("%s", (_name, open) => {
  it("round-trips every kind of value the services send", async () => {
    const db = await open();
    const at = new Date("2026-12-29T10:20:30.456Z");
    const [row] = await db.asApp((tx) => tx.query(
      `select $1::jsonb as obj, jsonb_typeof($1::jsonb) as kind, $2::text[] as list, 'filed' = any($3::complaint_status[]) as in_enum, ($4::numeric[])[2] as second,
              $5::timestamptz as at, $6::text as nothing, 1.5::numeric as num, 9000000000::bigint as big, $7::boolean as yes, $8::int as n, array_length($9::text[], 1) as empty`,
      [JSON.stringify({ a: [1, "x"], "q\"": null }), ["plain", 'q"uote', "back\\slash", "comma, brace}"], ["filed", "assigned"], [1, 1.5], at, null, true, 7, []],
    ));
    expect(row).toEqual({ obj: { a: [1, "x"], "q\"": null }, kind: "object", list: ["plain", 'q"uote', "back\\slash", "comma, brace}"], in_enum: true, second: expect.anything(), at, nothing: null, num: expect.anything(), big: 9000000000, yes: true, n: 7, empty: null });
    expect(Number(row!.second)).toBe(1.5);
    expect(Number(row!.num)).toBe(1.5);
  });
});
