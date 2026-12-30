import { AsyncLocalStorage } from "node:async_hooks";
import type { Tx } from "./types";

/** Counts the database work of one request, for the Server-Timing header. */
export interface Meter { queries: number; ms: number }
const meters = new AsyncLocalStorage<Meter>();

export const metered = <T>(meter: Meter, work: () => T): T => meters.run(meter, work);

/** Outside a request (scripts, tests) nothing is counted. */
export function counting(tx: Tx): Tx {
  const meter = meters.getStore();
  if (!meter) return tx;
  return {
    query: async (text, params) => {
      const began = performance.now();
      meter.queries += 1;
      try { return await tx.query(text, params); } finally { meter.ms += performance.now() - began; }
    },
  };
}

/** What a browser shows under Network > Timing. */
export const serverTiming = (meter: Meter, ms: number): string => `app;dur=${Math.round(ms)}, db;dur=${Math.round(meter.ms)};desc="${meter.queries} queries"`;

/** Only answers that are finished carry the numbers. A page is streamed: its headers leave before the first query,
 *  so the header would always say "0 queries". */
export function withTiming(response: Response, meter: Meter, ms: number): Response {
  if (/^text\/(html|x-component)/.test(response.headers.get("content-type") ?? "")) return response;
  const timed = new Response(response.body, response);
  timed.headers.set("server-timing", serverTiming(meter, ms));
  return timed;
}
