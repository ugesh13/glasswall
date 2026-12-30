import { z } from "zod";
import type { Tx } from "../db/types";

/** Counts from real public data. They never touch the demo cases (migration 0015, scripts/real-data.ts). */
const Row = z.object({ name: z.string(), filed: z.number(), closed: z.number(), rated: z.number(), one_star: z.number().nullable() });
const RealityCheck = z.object({
  source: z.object({ name: z.string(), page_url: z.url(), licence: z.string(), licence_url: z.url(), retrieved_on: z.string(), period_from: z.string(), period_to: z.string(), rows_read: z.number(), rows_dropped: z.number() }),
  totals: z.object({ filed: z.number(), closed: z.number(), rated: z.number(), one_star: z.number(), reopened: z.number() }),
  years: z.array(Row), categories: z.array(Row), wards: z.array(Row), categoryCount: z.number(), wardCount: z.number(),
});
export type RealityCheck = z.infer<typeof RealityCheck>;
export type RealityRow = z.infer<typeof Row>;

/** Run with asAnon. Null while no real data is loaded: the page then says so and shows nothing. */
export async function realityCheck(tx: Tx): Promise<RealityCheck | null> {
  const [row] = await tx.query<{ data: unknown }>("select public_reality_check() as data");
  return row?.data ? RealityCheck.parse(row.data) : null;
}
