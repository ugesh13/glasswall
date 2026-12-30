import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { acknowledge, answerInfo, assign, fileComplaint, handoff, requestInfo } from "@/lib/services/complaints";
import { overrideAudit, submitClosure } from "@/lib/services/closures";
import { erasePerson } from "@/lib/services/person";
import { reopenProven, verifyClosure } from "@/lib/services/verify";
import { runSweep } from "@/lib/services/sweep";
import { getCase, listMine, listQueue } from "@/lib/services/reads";
import { now as clockNow } from "@/lib/clock";
import type { SessionUser } from "@/lib/services/case-row";
import type { TestPg } from "./pg";
import { ARREARS, asha, auditor, claims, head01, off014, off015, off021, penOfficer, ravi, SPECIFIC, startFixture, streetlight, sup02, travel } from "./fixture";

let pg: TestPg;
beforeAll(async () => { pg = await startFixture(); });
afterAll(() => pg.close());

let n = 0;
/** Every complaint needs different words, or the duplicate check stops it. */
const words = ["lantern bridge corner", "market canal steps", "school wall junction", "temple tank road", "bus depot lane", "river ghat path", "park gate circle", "clinic side alley", "library front turn", "station rear yard", "quarry hill bend", "granary back street"];
const file = async (who: SessionUser = asha, extra: object = {}) => {
  const w = words[n++ % words.length]!;
  return pg.db.asApp((tx) => fileComplaint(tx, who, { ...streetlight, title: `Dead lamp at ${w} ${n}`, description: `${w} ${w} is without any light since ${n} days, pole ${n}${n} never glows, please act soon ${w}.`, ...extra }));
};
const toClosure = async (id: string, officer = off014, answer: "genuine" | "suspect" | "none" = "genuine", remark = `${SPECIFIC} Case note ${n}-${Math.floor(performance.now() * 1000)}.`) =>
  submitClosure(pg.db, officer, id, { remark, evidenceType: "photo_ref", evidenceNote: "Photo of the lamp" }, null, auditor(answer));
const status = async (id: string) => (await pg.ops("select status, escalation_level as level, owner_id, reopen_count, priority from complaints where id = $1", [id]))[0]!;
const sweep = () => pg.db.asApp((tx) => runSweep(tx, "everything"));
const detail = (u: SessionUser, id: string) => pg.db.asUser(claims(u), async (tx) => getCase(tx, await clockNow(tx), id));

describe("filing", () => {
  it("snapshots the time limit, logs the event and stores consent", async () => {
    const c = await file();
    expect(c.refNo).toMatch(/^GW\/\d{4}\/ROA\/\d{6}$/);
    expect(await pg.ops("select sla_hours, source from complaints where id = $1", [c.id])).toEqual([{ sla_hours: 120, source: "demo_user" }]);
    expect(await pg.ops("select event_type, actor_role from complaint_events where complaint_id = $1", [c.id])).toEqual([{ event_type: "filed", actor_role: "citizen" }]);
    expect((await pg.ops("select document from consent_log where profile_id = $1 order by document", [asha.id])).map((r) => r.document)).toEqual(["privacy", "terms"]);
  });

  it("stops a repeat of an open complaint, and files it anyway when the citizen insists", async () => {
    const first = await pg.db.asApp((tx) => fileComplaint(tx, ravi, streetlight));
    await expect(pg.db.asApp((tx) => fileComplaint(tx, ravi, streetlight))).rejects.toMatchObject({ status: 409, code: "POSSIBLE_DUPLICATE", extra: { existing: first } });
    const again = await pg.db.asApp((tx) => fileComplaint(tx, ravi, { ...streetlight, fileAnyway: true }));
    expect((await pg.ops("select event_type from complaint_events where complaint_id = $1 order by id", [again.id])).map((r) => r.event_type)).toEqual(["filed", "flagged"]);
  });

  it("refuses staff, and a category from another department", async () => {
    await expect(file(off014)).rejects.toMatchObject({ status: 403 });
    await expect(file(asha, { categoryId: ARREARS })).rejects.toMatchObject({ status: 422 });
  });
});

describe("custody", () => {
  it("lets an officer take a case, hand it over with a reason, and nobody else touch it", async () => {
    const { id } = await file();
    await expect(pg.db.asApp((tx) => assign(tx, off014, id, { officerId: off021.id }))).rejects.toMatchObject({ status: 403 });
    await expect(pg.db.asApp((tx) => assign(tx, penOfficer, id, {}))).rejects.toMatchObject({ status: 404 });
    expect(await pg.db.asApp((tx) => assign(tx, off014, id, {}))).toEqual({ status: "assigned" });
    await expect(pg.db.asApp((tx) => handoff(tx, off021, id, { toOfficerId: off015.id, reason: "Not my area at all" }))).rejects.toMatchObject({ status: 403 });
    await expect(pg.db.asApp((tx) => handoff(tx, off014, id, { toOfficerId: penOfficer.id, reason: "Not my area at all" }))).rejects.toMatchObject({ status: 403 });
    await pg.db.asApp((tx) => handoff(tx, off014, id, { toOfficerId: off021.id, reason: "Lane 7 belongs to OFF-021" }));
    expect(await status(id)).toMatchObject({ status: "assigned", owner_id: off021.id });
    const view = await detail(asha, id);
    expect(view?.custody.map((c) => [c.holder, c.kind, c.reason])).toEqual([["OFF-014", "assign", "Picked up from the department queue"], ["OFF-021", "handoff", "Lane 7 belongs to OFF-021"]]);
  });

  it("pauses the clock while the citizen owes an answer", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    await pg.db.asApp((tx) => requestInfo(tx, off014, id, "Which pole number is it?"));
    await travel(pg, 200);
    await sweep();
    expect(await status(id)).toMatchObject({ status: "pending_citizen_info", level: 0 });
    await expect(pg.db.asApp((tx) => answerInfo(tx, ravi, id, "Pole 88"))).rejects.toMatchObject({ status: 404 });
    await pg.db.asApp((tx) => answerInfo(tx, asha, id, "Pole 88"));
    const view = await detail(asha, id);
    expect(view?.status).toBe("in_progress");
    expect(view!.sla.elapsedMs).toBeLessThan(60_000);
  });
});

describe("a missed deadline cannot be hidden by acting before the next sweep", () => {
  const breaches = (id: string) => pg.ops("select level, reason from escalations where complaint_id = $1 order by level, reason::text desc", [id]);
  const lateCase = async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    await travel(pg, 121); // the limit is 120 hours, and no sweep has run since
    return id;
  };

  it("records the breach when a late closure goes to the citizen", async () => {
    const id = await lateCase();
    await toClosure(id);
    expect(await breaches(id)).toEqual([{ level: 1, reason: "sla_breach" }]);
    expect(await status(id)).toMatchObject({ status: "awaiting_citizen_verification", level: 1, owner_id: sup02.id });
  });

  it("records it when a late closure is forced through with an override", async () => {
    const id = await lateCase();
    await toClosure(id, off014, "suspect");
    await pg.db.asApp((tx) => overrideAudit(tx, off014, id, "The visit note is in the paper file of this office."));
    expect(await breaches(id)).toEqual([{ level: 1, reason: "sla_breach" }, { level: 1, reason: "audit_override" }]);
  });

  it("records it before a late question pauses the clock", async () => {
    const id = await lateCase();
    await pg.db.asApp((tx) => requestInfo(tx, off014, id, "Which pole number is it?"));
    expect(await breaches(id)).toEqual([{ level: 1, reason: "sla_breach" }]);
    expect(await status(id)).toMatchObject({ status: "pending_citizen_info", level: 1, owner_id: sup02.id });
  });
});

describe("closing", () => {
  it("sends a genuine closure to the citizen, who proves it", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    expect(await toClosure(id)).toMatchObject({ status: "awaiting_citizen_verification", audit: { verdict: "genuine", source: "model", fromCache: false } });
    expect(await pg.ops("select model, provider, latency_ms, input_tokens from closure_audits a join closures c on c.id = a.closure_id where c.complaint_id = $1", [id])).toEqual([{ model: "stub", provider: "workers-ai", latency_ms: 5, input_tokens: 1 }]);
    await expect(pg.db.asApp((tx) => verifyClosure(tx, ravi, id, { decision: "confirm" }, null))).rejects.toMatchObject({ status: 404 });
    await expect(pg.db.asApp((tx) => verifyClosure(tx, off014, id, { decision: "confirm" }, null))).rejects.toMatchObject({ status: 403 });
    expect(await pg.db.asApp((tx) => verifyClosure(tx, asha, id, { decision: "confirm" }, "dev"))).toEqual({ status: "resolved_confirmed" });
  });

  it("returns a remark that already closed another case, without asking the model", async () => {
    const [first, { id }] = [await file(), await file()];
    await pg.db.asApp((tx) => assign(tx, off014, first.id, {}));
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    await submitClosure(pg.db, off014, first.id, { remark: "Action taken. Case closed.", evidenceType: "none" }, null, auditor("suspect"));
    const calls: unknown[] = [];
    const r = await submitClosure(pg.db, off014, id, { remark: "ACTION TAKEN - case closed", evidenceType: "none" }, null, auditor("genuine", calls));
    expect(r).toMatchObject({ status: "closure_returned", audit: { verdict: "invalid", source: "precheck" } });
    expect(calls).toHaveLength(0);
  });

  it("drops a note that was typed before the officer chose \"no evidence\"", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    const calls: unknown[] = [];
    await submitClosure(pg.db, off014, id, { remark: `${SPECIFIC} Without evidence.`, evidenceType: "none", evidenceNote: "Left over photo 77" }, null, auditor("suspect", calls));
    expect(await pg.ops("select evidence_type, evidence_note from closures where complaint_id = $1", [id])).toEqual([{ evidence_type: "none", evidence_note: null }]);
    expect(calls).toHaveLength(1);
    expect(JSON.stringify(calls)).not.toContain("photo 77");
  });

  it("fails closed when the auditor gives no answer, and lets the officer try again", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    expect(await toClosure(id, off014, "none")).toMatchObject({ status: "closure_submitted", audit: { verdict: "unavailable", score: null } });
    expect(await toClosure(id, off014, "genuine")).toMatchObject({ status: "awaiting_citizen_verification" });
    expect((await pg.ops("select attempt from closures where complaint_id = $1 order by attempt", [id])).map((r) => r.attempt)).toEqual([1, 2]);
  });

  it("answers the same closure from the cache the second time", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    const remark = "Fitted a new lamp head at the canal steps on 3 April, work order 7781.";
    await toClosure(id, off014, "suspect", remark);
    await pg.ops("delete from closures where complaint_id = $1", [id]);
    await pg.ops("update complaints set status = 'in_progress' where id = $1", [id]);
    const calls: unknown[] = [];
    const again = await submitClosure(pg.db, off014, id, { remark, evidenceType: "photo_ref", evidenceNote: "Photo of the lamp" }, null, auditor("genuine", calls));
    expect(again.audit).toMatchObject({ verdict: "suspect", fromCache: true, source: "cache" });
    expect(calls).toHaveLength(0);
  });

  it("keeps one saved answer per model, and asks again when the model changed", async () => {
    const remark = "Fitted a new lamp head at the market canal on 4 April, work order 7782.";
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    const again = async (model: string, answer: "genuine" | "suspect") => {
      const calls: unknown[] = [];
      const r = await submitClosure(pg.db, off014, id, { remark, evidenceType: "none" }, null, { ...auditor(answer, calls), model, ask: async (p) => { const a = await auditor(answer, calls).ask!(p); return a && a !== "spent" ? { ...a, model } : null; } });
      await pg.ops("delete from closures where complaint_id = $1", [id]);
      await pg.ops("update complaints set status = 'in_progress', sla_stopped_at = null, closed_at = null where id = $1", [id]);
      return { verdict: r.audit.verdict, source: r.audit.source, asked: calls.length };
    };
    expect(await again("model-a", "suspect")).toEqual({ verdict: "suspect", source: "model", asked: 1 });
    expect(await again("model-b", "genuine")).toEqual({ verdict: "genuine", source: "model", asked: 1 });
    expect(await pg.ops("select model, verdict from audit_cache where model like 'model-%' order by model")).toEqual([{ model: "model-a", verdict: "suspect" }, { model: "model-b", verdict: "genuine" }]);
    expect(await again("model-a", "genuine")).toEqual({ verdict: "suspect", source: "cache", asked: 0 });
    // The prepared demo answers come from another model. They are used only where no answer of the active model exists.
    await pg.ops("update audit_cache set transport = 'claude-code-cli', model = 'prepared' where model = 'model-a'");
    expect(await again("model-b", "suspect")).toEqual({ verdict: "genuine", source: "cache", asked: 0 });
    expect(await again("model-c", "genuine")).toEqual({ verdict: "suspect", source: "cache", asked: 0 });
  });

  it("gives the day's audit token back when the model gave no answer", async () => {
    const used = async () => (await pg.ops("select hits from rate_limits where bucket like 'audit:%'"))[0]?.hits;
    await pg.ops("delete from rate_limits where bucket like 'audit%'");
    const [a, b, c] = [await file(), await file(), await file()];
    for (const { id } of [a, b, c]) await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    const capped = (id: string, answer: "genuine" | "none", calls: unknown[] = []) =>
      submitClosure(pg.db, off014, id, { remark: `${SPECIFIC} Token note ${id}.`, evidenceType: "none" }, null, { ...auditor(answer, calls), dailyCap: 1 });
    expect((await capped(a.id, "none")).audit.verdict).toBe("unavailable");
    expect(await used()).toBe(0);
    expect((await capped(b.id, "genuine")).audit.verdict).toBe("genuine");
    expect(await used()).toBe(1);
    const calls: unknown[] = [];
    expect((await capped(c.id, "genuine", calls)).audit.verdict).toBe("unavailable");
    expect(calls).toHaveLength(0);
    expect(await used(), "a refused request does not count either").toBe(1);
  });

  it("stores \"unavailable\" when the model call throws, so the case is never stuck", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    const r = await submitClosure(pg.db, off014, id, { remark: `${SPECIFIC} Thrown.`, evidenceType: "none" }, null, { ...auditor("none"), ask: async () => { throw new Error("network"); } });
    expect(r).toMatchObject({ status: "closure_submitted", audit: { verdict: "unavailable" } });
  });

  it("lets the officer try again when the server stopped before the audit was written", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    await toClosure(id, off014, "suspect");
    await toClosure(id, off014, "none");
    await pg.ops("delete from closure_audits where closure_id in (select id from closures where complaint_id = $1 and attempt = 2)", [id]);
    // Right after sending, the audit may still be running.
    await expect(toClosure(id)).rejects.toMatchObject({ status: 409 });
    await travel(pg, 0.1);
    expect(await toClosure(id)).toMatchObject({ status: "awaiting_citizen_verification" });
  });

  it("lets an officer override with a public trace: the supervisor is told, the level stays", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    await toClosure(id, off014, "suspect");
    await expect(pg.db.asApp((tx) => overrideAudit(tx, off021, id, "x".repeat(30)))).rejects.toMatchObject({ status: 403 });
    expect(await pg.db.asApp((tx) => overrideAudit(tx, off014, id, "The photo is in the paper file of this ward office."))).toEqual({ status: "awaiting_citizen_verification" });
    expect(await status(id)).toMatchObject({ level: 0, owner_id: off014.id });
    expect(await pg.ops("select level, reason, to_owner from escalations where complaint_id = $1", [id])).toEqual([{ level: 1, reason: "audit_override", to_owner: sup02.id }]);
  });
});

describe("rejection and escalation", () => {
  it("goes to the supervisor, then after four silent days to the department head", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    await toClosure(id);
    const out = await pg.db.asApp((tx) => verifyClosure(tx, asha, id, { decision: "reject", reasonCode: "NOT_FIXED" }, null));
    expect(out).toEqual({ status: "rejected_reopened", escalatedTo: "Department supervisor", level: 1 });
    expect(await status(id)).toMatchObject({ level: 1, owner_id: sup02.id, reopen_count: 1, priority: "urgent" });
    await expect(pg.db.asApp((tx) => assign(tx, sup02, id, { officerId: off014.id }))).rejects.toMatchObject({ status: 422 });
    await travel(pg, 96); // the new clock is 60 h, so 90 h is the 150% step
    await sweep();
    expect(await status(id)).toMatchObject({ level: 2, owner_id: head01.id });
    const view = await detail(asha, id);
    expect(view?.escalations.map((e) => [e.level, e.reason])).toEqual([[1, "citizen_rejection"], [2, "sla_breach"]]);
    expect(view?.escalations[1]?.notice).toContain("department head");
    const queue = await pg.db.asUser(claims(head01), async (tx) => listQueue(tx, await clockNow(tx), "escalations"));
    expect(queue.items.map((i) => i.id)).toContain(id);
    expect(await pg.db.asApp((tx) => acknowledge(tx, head01, id))).toEqual({ acknowledged: 2 });
  });

  it("walks an ignored case up the whole ladder, exactly once, with the hours adding up", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    await travel(pg, 245);
    await sweep();
    const first = await pg.ops("select level, reason, to_owner from escalations where complaint_id = $1 order by level", [id]);
    expect(first).toEqual([{ level: 1, reason: "sla_breach", to_owner: sup02.id }, { level: 2, reason: "sla_breach", to_owner: head01.id }, { level: 3, reason: "sla_breach", to_owner: null }]);
    await sweep();
    expect(await pg.ops("select count(*)::int as n from escalations where complaint_id = $1", [id])).toEqual([{ n: 3 }]);
    const view = await detail(asha, id);
    expect(view?.owner).toBe("Nodal grievance officer");
    expect(view?.custody.map((c) => c.holder)).toEqual(["OFF-014", "SUP-02", "SUP-01"]);
    const total = view!.custody.reduce((sum, c) => sum + c.hours, 0);
    expect(Math.abs(total - 245)).toBeLessThan(0.3);
  });

  it("closes without proof after seven silent days, and that is final", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    await toClosure(id);
    await travel(pg, 7 * 24 - 1);
    await sweep();
    expect(await status(id)).toMatchObject({ status: "awaiting_citizen_verification" });
    await travel(pg, 2);
    await sweep();
    expect(await status(id)).toMatchObject({ status: "closed_unverified" });
    await expect(pg.db.asApp((tx) => verifyClosure(tx, asha, id, { decision: "confirm" }, null))).rejects.toMatchObject({ status: 409 });
  });

  it("allows one reopen within 14 days of a confirmation, and needs a new confirmation afterwards", async () => {
    const { id } = await file();
    await pg.db.asApp((tx) => assign(tx, off014, id, {}));
    await toClosure(id);
    await pg.db.asApp((tx) => verifyClosure(tx, asha, id, { decision: "confirm" }, null));
    await travel(pg, 24);
    expect(await pg.db.asApp((tx) => reopenProven(tx, asha, id, "NOT_FIXED", "The lamp failed again"))).toMatchObject({ status: "rejected_reopened", level: 1 });
    const kept = () => pg.ops("select payload ->> 'comment' as comment, payload ->> 'reasonCode' as reason from complaint_events where complaint_id = $1 and event_type = 'verified_reject'", [id]);
    expect(await kept()).toEqual([{ comment: "The lamp failed again", reason: "NOT_FIXED" }]);
    await pg.db.asApp((tx) => assign(tx, sup02, id, { officerId: off021.id }));
    expect(await status(id)).toMatchObject({ status: "in_progress", owner_id: off021.id });
    await toClosure(id, off021);
    await expect(pg.ops("update complaints set status = 'resolved_confirmed' where id = $1", [id])).rejects.toThrow(/citizen confirm/);
    await pg.db.asApp((tx) => verifyClosure(tx, asha, id, { decision: "confirm" }, null));
    await expect(pg.db.asApp((tx) => reopenProven(tx, asha, id, "NOT_FIXED"))).rejects.toMatchObject({ status: 409 });
    await pg.db.asApp((tx) => erasePerson(tx, asha)); // "delete my data" reaches that comment too
    expect(await kept()).toEqual([{ comment: null, reason: "NOT_FIXED" }]);
  });
});

describe("lists", () => {
  it("shows a citizen only their own cases, and staff only their department", async () => {
    const mine = await pg.db.asUser(claims(ravi), async (tx) => listMine(tx, await clockNow(tx), {}));
    expect(mine.items).toHaveLength(2);
    for (const tab of ["mine", "unassigned", "escalations", "department"] as const) {
      expect((await pg.db.asUser(claims(penOfficer), async (tx) => listQueue(tx, await clockNow(tx), tab))).items).toHaveLength(0);
    }
    const dept = await pg.db.asUser(claims(sup02), async (tx) => listQueue(tx, await clockNow(tx), "department"));
    expect(dept.items.length).toBeGreaterThan(3);
    const used = dept.items.filter((i) => !i.sla.stopped).map((i) => i.sla.percent);
    expect(used).toEqual([...used].sort((a, b) => b - a));
  });
});
