/** A throwaway in-memory Postgres (PGlite) with the same roles and auth helpers Supabase provides. */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { makeDb, type Db, type Tx } from "@/lib/db/types";

const SUPABASE_STANDINS = `
  create role anon nologin; create role authenticated nologin;
  create role glasswall_app login noinherit; create role glasswall_ops login;
  grant anon, authenticated to glasswall_app with set true, inherit false;
  grant anon, authenticated to glasswall_ops;
  grant usage on schema public to public;
  grant usage, create on schema public to glasswall_ops;
  create schema auth; grant usage on schema auth to public;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  create schema seed authorization glasswall_ops; create schema private authorization glasswall_ops;
`;

export interface TestPg { db: Db; ops: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>; close: () => Promise<void> }

export async function startPg(): Promise<TestPg> {
  const pg = await PGlite.create();
  await pg.exec(SUPABASE_STANDINS);
  await pg.exec("set role glasswall_ops");
  for (const f of readdirSync("supabase/migrations").filter((x) => x.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  }
  await pg.exec("reset role");
  const ops: TestPg["ops"] = async (sql, params) =>
    pg.transaction(async (t) => {
      await t.exec("set local role glasswall_ops");
      return (await t.query<Record<string, unknown>>(sql, params)).rows;
    });
  const db = makeDb((fn) =>
    pg.transaction(async (t) => {
      await t.exec("set local role glasswall_app");
      const tx: Tx = { query: async <T,>(text: string, params: readonly unknown[] = []) => (await t.query<T>(text, [...params])).rows };
      return fn(tx);
    }),
  );
  return { db, ops, close: () => pg.close() };
}
