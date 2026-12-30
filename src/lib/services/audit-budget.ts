import type { Tx } from "../db/types";

/** The free amount of Workers AI is one number for the whole site and starts again at 00:00 UTC (05:30 IST).
 *  Judges try the site for days, so one visitor must not be able to use up a day (docs/DECISIONS.md). */
export interface Budget { day: number; network: number; browser: number; reserve: number; newcomer: number }
export const budgetOf = (day: number): Budget => ({ day, network: Math.ceil(day * 0.4), browser: Math.ceil(day * 0.12), reserve: Math.floor(day * 0.2), newcomer: 5 });

/** Salted hashes, never an address. The browser counts and not the officer, because judges share the demo people. */
export interface Asker { network: string; browser: string }
export type Refusal = "day" | "network" | "browser" | "reserve";

const AFTER = "It resets at 05:30 IST. This case stays unproven, and was not approved.";
export const REFUSED: Record<Refusal, string> = {
  day: `Audit capacity for today is used. ${AFTER}`,
  network: `This network has used its share of today's audits. ${AFTER}`,
  browser: `This browser has used its share of today's audits. ${AFTER}`,
  reserve: `The last audits of today are kept for new visitors. ${AFTER}`,
};

/** `used` is what was counted before this request. Null means "go ahead". */
export function decide(used: { day: number; network: number; browser: number }, b: Budget): Refusal | null {
  if (used.day >= b.day) return "day";
  if (used.browser >= b.browser) return "browser";
  if (used.network >= b.network) return "network";
  return used.day >= b.day - b.reserve && used.browser >= b.newcomer ? "reserve" : null;
}

const TODAY = "to_char(now() at time zone 'utc', 'YYYY-MM-DD')";
/** The day of the provider, read from the database so that every server agrees on it. */
export async function providerDay(tx: Tx): Promise<string> {
  const [row] = await tx.query<{ day: string }>(`select ${TODAY} as day`);
  if (!row) throw new Error("the database returned no date");
  return row.day;
}

/** Counts one audit, or says why there is none. The rows are locked in one fixed order, so two requests can
 *  neither slip through the last place together nor wait for each other. */
export async function takeAudit(tx: Tx, who: Asker, dailyCap: number): Promise<{ refused: Refusal } | { taken: string[] }> {
  const day = await providerDay(tx);
  const keys = { day: `audit:${day}`, network: `audit-net:${day}:${who.network}`, browser: `audit-own:${day}:${who.browser}` };
  const all = Object.values(keys).sort();
  await tx.query("insert into rate_limits (bucket, hits) select k, 0 from unnest($1::text[]) k on conflict (bucket) do nothing", [all]);
  const rows = await tx.query<{ bucket: string; hits: number }>("select bucket, hits from rate_limits where bucket = any($1::text[]) order by bucket for update", [all]);
  const hits = (key: string) => rows.find((r) => r.bucket === key)?.hits ?? 0;
  const refused = decide({ day: hits(keys.day), network: hits(keys.network), browser: hits(keys.browser) }, budgetOf(dailyCap));
  if (refused) return { refused };
  await tx.query("update rate_limits set hits = hits + 1 where bucket = any($1::text[])", [all]);
  return { taken: all };
}

/** Only answers count. The names hold the day, so an audit that ends after the reset is still given back to its own day. */
export const giveBackAudit = (tx: Tx, taken: string[]) => tx.query("update rate_limits set hits = greatest(hits - 1, 0) where bucket = any($1::text[])", [[...taken].sort()]);

export async function auditsToday(tx: Tx): Promise<number> {
  const [row] = await tx.query<{ hits: number }>(`select hits from rate_limits where bucket = 'audit:' || ${TODAY}`);
  return row?.hits ?? 0;
}
