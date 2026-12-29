/** Applies every new file in supabase/migrations, in order, each in its own transaction. */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { openSql } from "../src/lib/db/postgres";
import { loadEnv, requireEnv } from "./env";

loadEnv();
const sql = openSql(`${requireEnv("DATABASE_OPS_URL")}?sslmode=require`);
const DIR = "supabase/migrations";
try {
  await sql.unsafe(`create table if not exists private.schema_migrations (
    name text primary key, sha256 text not null, applied_at timestamptz not null default now())`);
  const done = new Map((await sql.unsafe("select name, sha256 from private.schema_migrations")).map((r) => [r.name as string, r.sha256 as string]));
  for (const name of readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort()) {
    const text = readFileSync(`${DIR}/${name}`, "utf8").replace(/\r\n/g, "\n");
    const sha = createHash("sha256").update(text).digest("hex");
    const previous = done.get(name);
    if (previous) {
      if (previous !== sha) throw new Error(`${name} changed after it was applied. Add a new migration instead.`);
      continue;
    }
    await sql.begin(async (tx) => {
      await tx.unsafe(text);
      await tx.unsafe("insert into private.schema_migrations (name, sha256) values ($1, $2)", [name, sha]);
    });
    console.log("applied", name);
  }
  console.log("database is up to date");
} finally {
  await sql.end();
}
