import postgres, { type Sql } from "postgres";
import { counting } from "./meter";
import { makeDb, type Db, type Tx } from "./types";

/** int8 and numeric arrive as strings by default. Every such value here fits in a JS number. */
const numeric = {
  to: 0,
  from: [20, 1700],
  serialize: (v: unknown) => String(v),
  parse: (v: string) => Number(v),
};

/** Our code passes JSON as text. The default would stringify that text a second time. */
const json = {
  to: 3802,
  from: [114, 3802],
  serialize: (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v)),
  parse: (v: string) => JSON.parse(v) as unknown,
};

export function openSql(url: string, max = 1): Sql {
  return postgres(url, {
    max,
    prepare: false,
    idle_timeout: 20,
    connect_timeout: 10,
    fetch_types: false,
    types: { numeric, json } as never,
    onnotice: () => {},
  });
}

export function postgresDb(sql: Sql): Db {
  return makeDb(async (fn) => {
    const out = await sql.begin(async (tx) => {
      const wrapped: Tx = {
        query: async <T,>(text: string, params: readonly unknown[] = []) =>
          (await tx.unsafe(text, params as never[])) as unknown as T[],
      };
      return { value: await fn(counting(wrapped)) };
    });
    return (out as { value: unknown }).value as never;
  });
}
