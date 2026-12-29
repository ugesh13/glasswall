/** Retention rule: complete cases typed by visitors are deleted after 30 days. `pnpm purge:demo [--days 30]` */
import { parseArgs } from "node:util";
import { openSql } from "../src/lib/db/postgres";
import { loadEnv, requireEnv } from "./env";

const { values } = parseArgs({ options: { days: { type: "string", default: "30" } } });
const days = Number(values.days);
if (!Number.isInteger(days) || days < 0) throw new Error("--days must be a whole number, 0 or more");
loadEnv();
const sql = openSql(`${requireEnv("DATABASE_OPS_URL")}?sslmode=require`);
try {
  const [done] = await sql.unsafe("select cases, consents from purge_visitor_data($1)", [days]);
  console.log(`deleted ${done?.cases} visitor cases and ${done?.consents} consent records older than ${days} days`);
} finally {
  await sql.end();
}
