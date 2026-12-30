import { describe, expect, it } from "vitest";
import { counting, type Meter, metered, serverTiming, withTiming } from "@/lib/db/meter";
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
  it("stands on finished answers only: a page is still being written when its headers leave, so it would say 0 queries", () => {
    const meter: Meter = { queries: 2, ms: 5 };
    const timing = (type: string) => withTiming(new Response("x", { status: 201, headers: { "content-type": type, "x-kept": "1" } }), meter, 9);
    expect(timing("application/json").headers.get("server-timing")).toContain("2 queries");
    expect([timing("application/json").status, timing("application/json").headers.get("x-kept")]).toEqual([201, "1"]);
    for (const page of ["text/html; charset=utf-8", "text/x-component"]) expect(timing(page).headers.has("server-timing"), page).toBe(false);
  });
  it("changes nothing outside a request", () => { expect(counting(tx)).toBe(tx); });
});
