import type { Tx } from "./db/types";

/** Times inside the business rules are epoch milliseconds, always passed in. */
export type Ms = number;

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** The application's "now": real time plus the time-machine offset stored in the database. */
export async function now(tx: Tx): Promise<Ms> {
  const [row] = await tx.query<{ t: Date }>("select app_now() as t");
  if (!row) throw new Error("app_now() returned no row");
  return row.t.getTime();
}

export const iso = (t: Ms): string => new Date(t).toISOString();
export const toMs = (d: Date | string): Ms => new Date(d).getTime();
export const toMsOrNull = (d: Date | string | null): Ms | null => (d === null ? null : toMs(d));
