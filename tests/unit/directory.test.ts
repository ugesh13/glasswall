import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { escalationEmail, type EmailFacts, withAddress } from "@/lib/directory/email";
import { type Office, pickOffice, type Place } from "@/lib/directory/offices";
import { deliver } from "@/lib/mail";
import { sameThing } from "@/lib/text";

interface FileRow { key: string; department: string | null; corporation: Office["corporation"]; role: Office["role"]; name: string; public_phone: string | null; public_email: string | null; note: string | null; source_url: string; verified: boolean }
const file = JSON.parse(readFileSync("data/directory/offices.json", "utf8")) as { retrieved_on: string; offices: FileRow[] };
const offices: Office[] = file.offices.map((o) => ({ ...o, id: o.key, dept_code: o.department, ward_codes: [], retrieved_on: file.retrieved_on }));
const place = (p: Partial<Place>): Place => ({ deptCode: "ROA", category: "Pothole", wardCode: null, corporation: null, level: 0, ...p });

describe("who is responsible", () => {
  it("sends water, power and national services to their own line", () => {
    expect(pickOffice(offices, place({ deptCode: "WAT", category: "Pipe leakage" }))).toMatchObject({ officeId: "bwssb", phone: "1916", fallback: null });
    expect(pickOffice(offices, place({ deptCode: "ELE", category: "Frequent power cuts", level: 3 }))).toMatchObject({ officeId: "bescom", phone: "1912" });
    expect(pickOffice(offices, place({ deptCode: "WAT", category: "Garbage not collected", corporation: "West" })).officeId).toBe("corp-west");
  });

  it("falls back to the helpline of the city, and says why", () => {
    expect(pickOffice(offices, place({}))).toMatchObject({ officeId: "gba-helpline", phone: "1533", fallback: "no_ward" });
    expect(pickOffice(offices, place({ corporation: "Central", wardCode: "CENTRAL-25", level: 1 }))).toMatchObject({ officeId: "corp-central", phone: null, fallback: "no_public_number", helpline: { phone: "1533" } });
    expect(pickOffice(offices, place({ corporation: "Central", level: 3 }))).toMatchObject({ officeId: "gba-chief", email: "comm@bbmp.gov.in", phone: null, helpline: { phone: "1533" } });
  });

  it("never shows a contact that nobody could check", () => {
    const rail = pickOffice(offices, place({ deptCode: "RAI", category: "Unclean coach" }));
    expect(rail).toMatchObject({ officeId: "rail-madad", phone: null, email: null, fallback: "not_verified" });
    expect(pickOffice([], place({}))).toMatchObject({ officeId: null, fallback: "unknown" });
  });

  it("prefers a ward office when the directory has one", () => {
    const ward: Office = { ...offices[0]!, id: "w25", role: "ward_office", corporation: "Central", ward_codes: ["CENTRAL-25"], public_phone: "08012345678" };
    expect(pickOffice([...offices, ward], place({ corporation: "Central", wardCode: "CENTRAL-25", level: 1 })).officeId).toBe("w25");
    expect(pickOffice([...offices, ward], place({ corporation: "Central", wardCode: "CENTRAL-26", level: 1 })).officeId).toBe("corp-central");
  });

  it("names a source and a day for every contact in the file", () => {
    for (const o of file.offices) expect(o.source_url, o.key).toMatch(/^https:\/\//);
    // Ten digits starting with 6 to 9 is a mobile phone, so somebody's own.
    for (const o of file.offices) expect(o.public_phone ?? "", o.key).not.toMatch(/^[6-9]\d{9}$/);
  });
});

describe("the ready e-mail", () => {
  const T = Date.UTC(2026, 11, 30);
  const facts: EmailFacts = { refNo: "GW/2026/ROA/000123", department: "Department of Roads", category: "Pothole", ward: "Indiranagar (Central)", officeName: "Office X", level: 1, reason: "citizen_rejection", at: T, filedAt: T - 6 * 86_400_000, openMs: 6 * 86_400_000, limitMs: 5 * 86_400_000, claimedAt: T - 86_400_000, returned: false, answer: "reject", meToo: 2 };
  it("states facts only, and carries the public link", () => {
    const mail = escalationEmail(facts);
    expect(mail.subject).toBe("GW/2026/ROA/000123: Pothole, escalated to level 1");
    expect(mail.body).toContain("Open for: 6d. Time limit: 5d.");
    expect(mail.body).toContain("The citizen answered: it is not fixed.");
    expect(mail.body).toContain("Other citizens who reported the same: 2");
    expect(withAddress(mail.body, "https://site.test/")).toContain("\nhttps://site.test/case/GW-2026-ROA-000123");
    expect(escalationEmail({ ...facts, claimedAt: null, answer: null, ward: null }).body).toMatch(/no closure yet[\s\S]*no answer yet/);
  });
});

describe("sending", () => {
  const mail = { officeAddress: "office@gov.test", subject: "S", text: "T" };
  it("can reach only the test address while the site is a demo", async () => {
    const transport = vi.fn(async () => undefined);
    expect(await deliver({ demo: true, testAddress: null, transport }, mail)).toMatchObject({ sent: false });
    expect(transport).not.toHaveBeenCalled();
    expect(await deliver({ demo: true, testAddress: "team@test.test", transport }, mail)).toEqual({ sent: true });
    expect(transport).toHaveBeenCalledWith({ to: "team@test.test", subject: "[Demo] S", text: "T" });
  });
  it("says so when nothing was sent", async () => {
    expect(await deliver({ demo: true, testAddress: "team@test.test", transport: null }, mail)).toMatchObject({ sent: false, reason: expect.stringContaining("No mail service") });
    expect(await deliver({ demo: false, testAddress: null, transport: vi.fn() }, { ...mail, officeAddress: null })).toMatchObject({ sent: false });
    expect(await deliver({ demo: false, testAddress: null, transport: async () => { throw new Error("x"); } }, mail)).toMatchObject({ sent: false });
  });
});

describe("the same problem in other words", () => {
  it.each([
    [true, "Big pothole outside the metro station, bikes fall into it", "There is a deep pothole at the metro station and two bikes fell"],
    [true, "Streetlight at lane 7 is dark every night", "The streetlight in lane 7 does not glow at night"],
    [false, "Streetlight at lane 7 is dark every night", "The streetlight in lane 12 does not glow at night"],
    [false, "Pothole near the school gate", "Broken footpath slab outside the bakery on the main road"],
  ])("%s: %s", (same, a, b) => { expect(sameThing(a, b) >= 0.3).toBe(same); });
});
