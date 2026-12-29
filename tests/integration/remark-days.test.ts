import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type AuditInput, auditHash } from "@/lib/auditor/input";
import { dayNamed, explainFor, redate, withoutDay } from "@/lib/remark-dates";
import { startPg, type TestPg } from "./pg";

const t = (remark: string, evidenceNote: string | null = null) => ({ remark, evidenceNote });
const at = (iso: string) => Date.parse(`${iso}+05:30`);

// remark, note, filed, sent, expected day (all times in India)
const CASES: [string, string, string | null, string, string, string][] = [
  ["no clock time: the day of sending", "Lamp replaced on 3 Nov", null, "2026-12-20T09:00", "2026-12-28T11:00", "28 Dec"],
  ["clock time already past", "Lamp replaced on 3 Nov at 10:30", null, "2026-12-20T09:00", "2026-12-28T11:00", "28 Dec"],
  ["clock time still to come: the day before", "Lamp replaced on 3 Nov", "Tested at 20:15 on 3 Nov", "2026-12-20T09:00", "2026-12-28T11:00", "27 Dec"],
  ["never before the complaint", "Lamp replaced on 3 Nov at 20:15", null, "2026-12-28T09:00", "2026-12-28T11:00", "28 Dec"],
  ["just after midnight in India", "Lamp replaced on 29 Dec", null, "2026-12-20T09:00", "2026-12-31T00:20", "31 Dec"],
  ["over the new year", "Lamp replaced on 29 Dec at 23:55", null, "2026-12-20T09:00", "2027-01-01T08:00", "31 Dec"],
];

describe("the day a remark names", () => {
  let pg: TestPg;
  beforeAll(async () => { pg = await startPg(); }, 60_000);
  afterAll(() => pg.close());

  it.each(CASES)("%s", async (_name, remark, note, filed, sent, day) => {
    const moved = redate(t(remark, note), at(filed), at(sent));
    expect(dayNamed(moved)).toBe(day);
    const [sql] = await pg.ops("select private.fitting_day(concat_ws(' ', $1::text, $2::text), $3::timestamptz, $4::timestamptz) as day", [remark, note, new Date(at(filed)).toISOString(), new Date(at(sent)).toISOString()]);
    expect(sql?.day).toBe(day);
    const [text] = await pg.ops("select private.swap_day($1, $2) as remark, private.swap_day($3, $2) as note", [remark, day, note]);
    expect(text).toEqual({ remark: moved.remark, note: moved.evidenceNote });
  });

  it("leaves a remark without a day, or with two days, alone", async () => {
    for (const text of [t("Action taken. Case closed."), t("Visited on 3 Dec, pipe replaced on 5 Dec")]) {
      expect(redate(text, at("2026-12-20T09:00"), at("2026-12-28T11:00"))).toEqual(text);
      expect(withoutDay(text)).toEqual(text);
    }
    const [row] = await pg.ops("select private.fitting_day('Action taken.', now(), now()) as day, private.swap_day('Action taken.', null) as body");
    expect(row).toEqual({ day: null, body: "Action taken." });
  });

  it("finds a saved audit again on another day, but not for another text", async () => {
    const input = (remark: string): AuditInput => ({ department: "Roads", category: "Streetlight", title: "Dark lane", description: "No light", zone: "Zone C", priority: "normal", filedToClosureHours: 5, slaHours: 120, handoffCount: 0, attempt: 1, remark, evidenceType: "none", evidenceNote: null });
    const saved = await auditHash(input("Lamp replaced on 28 Dec"));
    expect(await auditHash(input("Lamp replaced on 4 Jan"))).toBe(saved);
    expect(await auditHash(input("Lamp cleaned on 28 Dec"))).not.toBe(saved);
    expect(explainFor("States a lamp was replaced on 28 Dec.", t("Lamp replaced on 4 Jan"))).toBe("States a lamp was replaced on 4 Jan.");
  });
});
