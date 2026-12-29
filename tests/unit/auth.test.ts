import { describe, expect, it } from "vitest";
import { sessionFromClaims } from "@/lib/auth/claims";
import { rolesFor, safeNext } from "@/lib/auth/next-path";
import { PERSONAS } from "@/lib/auth/personas";
import { PERSONAS as SEEDED } from "../../scripts/lib/reference";

const sub = "6f9619ff-8b86-4d01-b42d-00cf4fc964ff";
const dept = "7f9619ff-8b86-4d01-b42d-00cf4fc964ff";

describe("reading a session token", () => {
  it("takes the role from app_metadata and ignores user_metadata", () => {
    const s = sessionFromClaims({ sub, app_metadata: { role: "citizen" }, user_metadata: { role: "admin" } });
    expect(s?.user).toEqual({ id: sub, role: "citizen", departmentId: null });
    expect(s?.claims).toEqual({ sub, role: "authenticated", app_metadata: { role: "citizen", department_id: null } });
  });
  it("refuses tokens without a known role, and staff without a department", () => {
    expect(sessionFromClaims({ sub, user_metadata: { role: "admin" } })).toBeNull();
    expect(sessionFromClaims({ sub, app_metadata: { role: "root" } })).toBeNull();
    expect(sessionFromClaims({ sub, app_metadata: { role: "officer" } })).toBeNull();
    expect(sessionFromClaims({ sub, app_metadata: { role: "officer", department_id: dept } })?.user.departmentId).toBe(dept);
  });
});

describe("where to go after sign-in", () => {
  it("only follows links into the person's own area", () => {
    expect(safeNext("/citizen/new", "citizen")).toBe("/citizen/new");
    for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "/officer", "/citizenship", "/citizen?x=1", null, 5]) expect(safeNext(bad, "citizen")).toBeNull();
  });
  it("knows which areas are private", () => {
    expect(rolesFor("/admin")).toEqual(["admin"]);
    expect(rolesFor("/officer/abc")).toEqual(["officer", "supervisor"]);
    expect(rolesFor("/scoreboard")).toBeNull();
  });
});

it("offers exactly the people the seed script creates", () => {
  expect(PERSONAS.map((p) => [p.key, p.email, p.role])).toEqual(SEEDED.map((p) => [p.key, p.email, p.person.role]));
});
