import { describe, expect, it } from "vitest";
import { counting, type Meter, metered, serverTiming } from "@/lib/db/meter";
import type { Tx } from "@/lib/db/types";

const tx: Tx = { query: async (text) => { if (text === "bad") throw new Error("x"); return []; } };

describe("the timing of a request", () => {
  it("counts every query of its own request, also failed ones, and nothing of another request", async () => {
    const a: Meter = { queries: 0, ms: 0 }, b: Meter = { queries: 0, ms: 0 };
    await Promise.all([
      metered(a, async () => { const t = counting(tx); await t.query("1"); await t.query("2"); await t.query("bad").catch(() => {}); }),
      metered(b, async () => { await counting(tx).query("1"); }),
    ]);
    expect([a.queries, b.queries]).toEqual([3, 1]);
    expect(serverTiming({ queries: 3, ms: 12.4 }, 40.6)).toBe('app;dur=41, db;dur=12;desc="3 queries"');
  });
  it("changes nothing outside a request", () => { expect(counting(tx)).toBe(tx); });
});
