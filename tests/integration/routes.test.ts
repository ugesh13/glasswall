/// <reference types="vite/client" />
/** Calls the real route files with a stand-in session and an in-memory Postgres. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/auth/claims";
import { admin, asha, claims, off014, off021, penOfficer, ravi, startFixture, streetlight, sup02 } from "./fixture";
import type { SessionUser } from "@/lib/services/case-row";
import type { TestPg } from "./pg";
import { kept } from "../stubs/workers";

const SITE = "https://glasswall.test";
const state = vi.hoisted(() => ({ session: null as unknown, pg: null as unknown, cookies: new Map<string, string>() }));
vi.mock("@/lib/db", () => ({ withDb: (fn: (db: unknown) => unknown) => fn((state.pg as { db: unknown }).db) }));
vi.mock("@/lib/auth/session", () => ({ getSession: async () => state.session }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (state.cookies.has(n) ? { value: state.cookies.get(n) } : undefined), set: (n: string, v: string) => state.cookies.set(n, v), getAll: () => [] }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); }, notFound: () => { throw new Error("notFound"); } }));

const as = (user: SessionUser | null) => { state.session = user && ({ user, persona: null, claims: claims(user) } satisfies Session); };

const routes = import.meta.glob("../../src/app/api/**/route.ts") as Record<string, () => Promise<Record<string, (r: Request, c: { params: Promise<Record<string, string> | null> }) => Promise<Response>>>>;
interface Call { method?: string; body?: unknown; params?: Record<string, string>; headers?: Record<string, string>; query?: string }
async function call(path: string, { method = "POST", body, params, headers = {}, query = "" }: Call = {}): Promise<{ status: number; body: Record<string, never> & { error?: { code: string; fields?: Record<string, string>; requestId?: string } }; headers: Headers }> {
  const mod = await routes[`../../src/app/api/${path}/route.ts`]!();
  const mutating = method !== "GET";
  const res = await mod[method]!(new Request(`${SITE}/api/${path}${query}`, {
    method, headers: { "cf-connecting-ip": "203.0.113.7", ...(mutating ? { origin: SITE, "content-type": "application/json" } : {}), ...headers },
    ...(mutating && body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
  }), { params: Promise.resolve(params ?? null) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : {}, headers: res.headers };
}

let pg: TestPg;
beforeAll(async () => {
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.test", NEXT_PUBLIC_SUPABASE_ANON_KEY: "x".repeat(24), NEXT_PUBLIC_SITE_URL: SITE, DEMO_MODE: "true",
    DEMO_PASSWORD: "p".repeat(32), CRON_SECRET: "c".repeat(32), DEMO_FALLBACK_AUDITS: "true", ANTHROPIC_API_KEY: "",
  });
  pg = await startFixture();
  state.pg = pg;
});
afterAll(() => pg.close());
beforeEach(async () => { as(null); await pg.ops("delete from rate_limits"); });

const complaint = { ...streetlight, consent: { privacy: true, terms: true } };
let serial = 0;
const file = async (): Promise<string> => {
  as(asha);
  const w = ["lantern", "canal", "temple", "station", "quarry", "granary", "harbour", "orchard", "museum", "stadium", "foundry", "nursery"][serial++ % 12]!;
  const r = await call("complaints", { body: { ...complaint, title: `Lamp ${w} ${serial} broken`, description: `${w} ${w} ${serial}${serial} stays dark every single night near ${w} number ${serial}.` } });
  expect(r.status).toBe(201);
  return (r.body as unknown as { id: string }).id;
};

const ANY = "00000000-0000-4000-a000-00000000dead";
/** [path, method, roles that may call it, a valid body] */
const TABLE: [string, string, SessionUser["role"][], unknown][] = [
  ["complaints", "POST", ["citizen"], complaint],
  ["complaints/mine", "GET", ["citizen"], undefined],
  ["complaints/[id]", "GET", ["citizen", "officer", "supervisor", "admin"], undefined],
  ["complaints/[id]/info-response", "POST", ["citizen"], { text: "Pole 12" }],
  ["complaints/[id]/verify", "POST", ["citizen"], { decision: "confirm" }],
  ["complaints/[id]/reopen", "POST", ["citizen"], { reasonCode: "NOT_FIXED" }],
  ["complaints/[id]/assign", "POST", ["officer", "supervisor"], {}],
  ["complaints/[id]/handoff", "POST", ["officer", "supervisor"], { toOfficerId: ANY, reason: "Belongs to that lane" }],
  ["complaints/[id]/info-request", "POST", ["officer", "supervisor"], { question: "Which pole number is it?" }],
  ["complaints/[id]/closure", "POST", ["officer", "supervisor"], { remark: "Lamp 12 was replaced on 3 Dec.", evidenceType: "none" }],
  ["complaints/[id]/closure/override", "POST", ["officer", "supervisor"], { justification: "The visit note is in the paper file here." }],
  ["complaints/[id]/acknowledge", "POST", ["supervisor"], undefined],
  ["officer/queue", "GET", ["officer", "supervisor"], undefined],
  ["admin/clock/advance", "POST", ["admin"], { reset: true }],
  ["admin/sweep", "POST", ["admin"], undefined],
  ["admin/integrity", "GET", ["admin"], undefined],
  ["admin/integrity/[id]", "POST", ["admin"], { status: "dismissed" }],
  ["admin/calls", "POST", ["admin"], { lang: "en" }],
  ["drafts/[id]/send", "POST", ["supervisor", "admin"], undefined],
  ["me/export", "GET", ["citizen"], undefined],
];

describe("who may call what", () => {
  for (const [path, method, allowed, body] of TABLE) {
    it(`${method} ${path}`, async () => {
      as(null);
      expect((await call(path, { method, body, params: { id: ANY } })).status, "signed out").toBe(401);
      for (const user of [asha, off014, sup02, admin]) {
        as(user);
        const { status } = await call(path, { method, body, params: { id: ANY } });
        if (allowed.includes(user.role)) expect([200, 201, 404, 409, 422], `${user.role} is allowed`).toContain(status);
        else expect(status, `${user.role} is refused`).toBe(403);
      }
    });
  }

  it("covers every protected route file", () => {
    const listed = new Set(TABLE.map(([p]) => `../../src/app/api/${p}/route.ts`));
    const rest = Object.keys(routes).filter((r) => !listed.has(r) && !r.includes("/public/"));
    expect(rest.sort()).toEqual(["admin/reset", "calls/[id]/turns", "calls", "cron/sweep", "health", "me"].map((p) => `../../src/app/api/${p}/route.ts`));
  });

  it("answers 404, not 403, for somebody else's case", async () => {
    const id = await file();
    as(ravi);
    expect((await call("complaints/[id]", { method: "GET", params: { id } })).status).toBe(404);
    expect((await call("complaints/[id]/verify", { params: { id }, body: { decision: "confirm" } })).status).toBe(404);
    as(penOfficer);
    expect((await call("complaints/[id]", { method: "GET", params: { id } })).status).toBe(404);
    expect((await call("complaints/[id]/assign", { params: { id }, body: {} })).status).toBe(404);
    as(asha);
    expect((await call("complaints/[id]", { method: "GET", params: { id } })).status).toBe(200);
    expect((await call("complaints/[id]", { method: "GET", params: { id: "../../etc" } })).status).toBe(404);
  });
});

describe("what a request must look like", () => {
  it("refuses other websites and anything that is not JSON", async () => {
    as(asha);
    expect((await call("complaints", { body: complaint, headers: { origin: "https://evil.test" } })).status).toBe(403);
    expect((await call("complaints", { body: complaint, headers: { "content-type": "text/plain" } })).status).toBe(400);
    expect((await call("complaints", { body: "{not json" })).body.error?.code).toBe("MALFORMED");
    expect((await call("complaints", { body: `"${"x".repeat(40_000)}"` })).status).toBe(400);
  });

  it("stops reading a request that is far too large, instead of taking all of it into memory", async () => {
    as(asha);
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({ pull(c) { sent += 1; if (sent > 5000) c.close(); else c.enqueue(new Uint8Array(1024).fill(32)); } });
    const { POST } = (await routes["../../src/app/api/complaints/route.ts"]!()) as { POST: (r: Request, c: { params: Promise<null> }) => Promise<Response> };
    const res = await POST(new Request(`${SITE}/api/complaints`, { method: "POST", headers: { origin: SITE, "content-type": "application/json" }, body: endless, duplex: "half" } as RequestInit), { params: Promise.resolve(null) });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { message: string } }).error.message).toBe("The request is too large.");
    expect(sent).toBeLessThan(100);
  });

  it("names the field that is wrong, refuses unknown fields and missing consent", async () => {
    as(asha);
    const short = await call("complaints", { body: { ...complaint, title: "Hm" } });
    expect(short.status).toBe(422);
    expect(short.body.error?.fields?.title).toContain("at least 5");
    expect(short.body.error?.requestId).toBe(short.headers.get("x-request-id"));
    expect((await call("complaints", { body: { ...complaint, status: "resolved_confirmed" } })).status).toBe(422);
    expect((await call("complaints", { body: { ...complaint, consent: { privacy: false, terms: true } } })).status).toBe(422);
    expect((await call("complaints", { body: { ...complaint, priority: "urgent" } })).body.error?.fields?.urgentReason).toBeTruthy();
  });

  it("offers the open twin of a repeated complaint", async () => {
    as(ravi);
    const first = await call("complaints", { body: complaint });
    const again = await call("complaints", { body: complaint });
    expect(again.status).toBe(409);
    expect(again.body.error).toMatchObject({ code: "POSSIBLE_DUPLICATE", existing: { id: (first.body as unknown as { id: string }).id } });
  });

  it("limits how many complaints one person files, and refuses the 6th in an hour", async () => {
    for (let i = 0; i < 5; i++) await file();
    const blocked = await call("complaints", { body: complaint });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error?.code).toBe("RATE_LIMITED");
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(3000);
  });

  it("does not count a warning about a duplicate, or a mistake in the form, as a filed complaint", async () => {
    const id = await file();
    const twin = await pg.ops("select title, description from complaints where id = $1", [id]);
    const again = { ...complaint, ...twin[0] };
    for (let i = 0; i < 6; i++) expect((await call("complaints", { body: again })).status).toBe(409);
    expect((await call("complaints", { body: { ...complaint, title: "x" } })).status).toBe(422);
    for (let i = 0; i < 4; i++) expect((await call("complaints", { body: { ...again, fileAnyway: true } })).status).toBe(201);
    expect((await call("complaints", { body: { ...again, fileAnyway: true } })).status).toBe(429);
  });

  it("still stops a flood of requests that file nothing", async () => {
    as(asha);
    const codes = [];
    for (let i = 0; i < 31; i++) codes.push((await call("complaints", { body: { ...complaint, title: "x" } })).status);
    expect(codes.filter((c) => c === 422)).toHaveLength(30);
    expect(codes.at(-1)).toBe(429);
  });

  it("counts every request against the route's own limit, but gives the filing token back when nothing was filed", async () => {
    const id = await file();
    const twin = await pg.ops("select title, description from complaints where id = $1", [id]);
    const hits = async (name: string) => (await pg.ops("select hits from rate_limits where bucket like $1 || ':%'", [name]))[0]?.hits;
    expect([await hits("file-try"), await hits("file")]).toEqual([1, 1]);
    expect((await call("complaints", { body: { ...complaint, ...twin[0] } })).status).toBe(409);
    expect([await hits("file-try"), await hits("file")]).toEqual([2, 1]);
  });

  it("puts a limit on every route that changes something, except the timer with its own secret", () => {
    const source = import.meta.glob("../../src/app/api/**/route.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const open = Object.entries(source).filter(([, code]) => /export const (POST|PUT|PATCH|DELETE)/.test(code) && !code.includes("limit: LIMITS.")).map(([path]) => path);
    expect(open).toEqual(["../../src/app/api/cron/sweep/route.ts"]);
  });

  it("lets a change finish even when the visitor closes the page, and reads do not need that", async () => {
    kept.length = 0;
    await file();
    expect(kept).toHaveLength(1);
    await expect(kept[0]).resolves.toMatchObject({ refNo: expect.stringMatching(/^GW/) });
    await call("complaints/mine", { method: "GET" });
    expect(kept).toHaveLength(1);
  });

  it("limits public reads per network, not per person", async () => {
    const codes = await Promise.all(Array.from({ length: 61 }, () => call("public/patterns", { method: "GET" }).then((r) => r.status)));
    expect(codes.filter((c) => c === 429)).toHaveLength(1);
    expect((await call("public/patterns", { method: "GET", headers: { "cf-connecting-ip": "198.51.100.1" } })).status).toBe(200);
  });
});

describe("the main path over HTTP", () => {
  it("files, assigns, returns a weak closure and keeps an unaudited one pending", async () => {
    const id = await file();
    as(off014);
    expect((await call("complaints/[id]/assign", { params: { id }, body: {} })).body).toMatchObject({ status: "assigned" });
    expect((await call("officer/queue", { method: "GET", query: "?tab=mine" })).body).toMatchObject({ tab: "mine" });
    expect((await call("complaints/[id]/handoff", { params: { id }, body: { toOfficerId: off021.id, reason: "Lane 7 is yours" } })).status).toBe(200);
    as(off021);
    // No API key in this test: the fixed checks still work, and everything else fails closed.
    const weak = await call("complaints/[id]/closure", { params: { id }, body: { remark: "Action taken. Closed.", evidenceType: "none" } });
    expect(weak.status).toBe(200);
    const pending = weak.body as unknown as { status: string; audit: { verdict: string } };
    expect([["closure_returned", "invalid"], ["closure_submitted", "unavailable"]]).toContainEqual([pending.status, pending.audit.verdict]);
    expect(state.cookies.get("gw_device")).toMatch(/^[0-9a-f-]{36}$/);
    as(asha);
    expect((await call("complaints/[id]/verify", { params: { id }, body: { decision: "confirm" } })).status).toBe(409);
  });
});

describe("public answers", () => {
  it("validates its input and hides unknown cases", async () => {
    expect((await call("public/cases/[ref]", { method: "GET", params: { ref: "GW-2026-ROA-999999" } })).status).toBe(404);
    expect((await call("public/cases/[ref]", { method: "GET", params: { ref: "' or 1=1" } })).status).toBe(404);
    expect((await call("public/scoreboard", { method: "GET", query: "?from=yesterday" })).status).toBe(422);
    expect((await call("public/scoreboard/[dept]", { method: "GET", params: { dept: "zzz" } })).status).toBe(404);
    expect((await call("public/complaints", { method: "GET", query: "?dept=ROA&status=filed" })).status).toBe(200);
    expect((await call("public/metrics", { method: "GET" })).body).toMatchObject({ run: null });
  });
});

describe("demo controls and personal data", () => {
  it("needs the typed word to reset, and demo mode for the clock", async () => {
    as(admin);
    expect((await call("admin/reset", { body: { confirm: "yes" } })).status).toBe(422);
    as(off014);
    expect((await call("admin/reset", { body: { confirm: "RESET" } })).status).toBe(403);
  });

  it("lets the timer in only with the secret", async () => {
    expect((await call("cron/sweep", { headers: {} })).status).toBe(401);
    expect((await call("cron/sweep", { headers: { authorization: `Bearer ${"d".repeat(32)}` } })).status).toBe(401);
    expect((await call("cron/sweep", { headers: { authorization: `Bearer ${"c".repeat(32)}` } })).status).toBe(200);
  });

  it("clears old rate-limit counters, because each one holds a hashed network address", async () => {
    await pg.ops("insert into rate_limits (bucket, window_start, hits) values ('login:old', now() - interval '3 days', 1), ('login:new', now(), 1)");
    expect((await call("cron/sweep", { headers: { authorization: `Bearer ${"c".repeat(32)}` } })).status).toBe(200);
    expect((await pg.ops("select bucket from rate_limits where bucket like 'login:%'")).map((r) => r.bucket)).toEqual(["login:new"]);
  });

  it("includes the answers a citizen gave to closures in their export", async () => {
    const id = await file();
    await pg.ops("insert into closures (id, complaint_id, officer_id, remark, attempt, remark_key) values ('00000000-0000-4000-a000-0000000c1051', $1, $2, 'Lamp replaced at pole 9.', 1, 'k')", [id, off014.id]);
    await pg.ops("insert into citizen_verifications (complaint_id, closure_id, citizen_id, decision, reason_code, comment) values ($1, '00000000-0000-4000-a000-0000000c1051', $2, 'reject', 'NOT_FIXED', 'Still dark at my gate')", [id, asha.id]);
    as(asha);
    expect(JSON.stringify((await call("me/export", { method: "GET" })).body)).toContain("Still dark at my gate");
  });

  it("exports a person's own data and removes their words, but keeps the case", async () => {
    const id = await file();
    as(asha);
    const mine = JSON.stringify((await call("me/export", { method: "GET" })).body);
    expect(mine).toContain("stays dark every single night");
    expect(mine).not.toContain(ravi.id);
    as(off014);
    expect((await call("me", { method: "DELETE", body: { confirm: "DELETE" } })).status).toBe(403);
    as(asha);
    expect((await call("me", { method: "DELETE", body: {} })).status).toBe(422);
    expect((await call("me", { method: "DELETE", body: { confirm: "DELETE" } })).status).toBe(204);
    expect(await pg.ops("select title, status, source from complaints where id = $1", [id])).toEqual([{ title: "Removed on request", status: "filed", source: "demo_user" }]);
    expect((await pg.ops("select count(*)::int as n from consent_log where profile_id = $1", [asha.id]))[0]?.n).toBe(0);
    await expect(pg.ops("update complaint_events set payload = '{}' where complaint_id = $1", [id])).rejects.toThrow("append-only");
  });
});
