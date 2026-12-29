import "server-only";
import { env } from "cloudflare:workers";
import { openSql, postgresDb } from "./postgres";
import type { Db } from "./types";

interface Bindings {
  HYPERDRIVE: { connectionString: string };
}

/** A Worker may not share a socket between requests, so each request opens its own client.
 *  Hyperdrive keeps the real database connections warm behind it. */
export async function withDb<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  const sql = openSql((env as unknown as Bindings).HYPERDRIVE.connectionString, 4);
  try {
    return await fn(postgresDb(sql));
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
}
