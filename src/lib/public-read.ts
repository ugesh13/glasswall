import "server-only";
import { withDb } from "./db";
import type { Tx } from "./db/types";

/** Public pages read as `anon`, so the database itself keeps everything private out of reach. */
export const publicRead = <T,>(fn: (tx: Tx) => Promise<T>): Promise<T> => withDb((db) => db.asAnon(fn));

export type Search = Promise<Record<string, string | string[] | undefined>>;
/** The first value of each query parameter; empty ones count as missing. */
export async function searchOf(search: Search): Promise<Record<string, string | undefined>> {
  return Object.fromEntries(Object.entries(await search).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v) || undefined]));
}
