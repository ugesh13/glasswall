/** Two small departments and one person per role, enough to test every rule about who may do what. */
import type { SessionUser } from "@/lib/services/case-row";
import type { Claims } from "@/lib/db/types";
import type { AuditorDeps } from "@/lib/services/closures";
import type { AuditResult } from "@/lib/auditor/schema";
import { startPg, type TestPg } from "./pg";

const id = (n: number) => `00000000-0000-4000-a000-${String(n).padStart(12, "0")}`;
export const ROADS = id(1), PENSIONS = id(2), STREETLIGHT = id(11), ARREARS = id(12);

const user = (n: number, role: SessionUser["role"], departmentId: string | null = null): SessionUser => ({ id: id(n), role, departmentId });
export const asha = user(101, "citizen"), ravi = user(102, "citizen");
export const off014 = user(201, "officer", ROADS), off021 = user(202, "officer", ROADS), off015 = user(203, "officer", ROADS);
export const sup02 = user(211, "supervisor", ROADS), head01 = user(212, "supervisor", ROADS);
export const penOfficer = user(301, "officer", PENSIONS), penSup = user(311, "supervisor", PENSIONS), penHead = user(312, "supervisor", PENSIONS);
export const admin = user(401, "admin");

export const claims = (u: SessionUser): Claims => ({ sub: u.id, role: "authenticated", app_metadata: { role: u.role, department_id: u.departmentId } });

export async function startFixture(): Promise<TestPg> {
  const pg = await startPg();
  await pg.ops("insert into departments (id, code, name) values ($1, 'ROA', 'Roads'), ($2, 'PEN', 'Pensions')", [ROADS, PENSIONS]);
  await pg.ops("insert into categories (id, department_id, name) values ($1, $2, 'Streetlight not working'), ($3, $4, 'Arrears pending')", [STREETLIGHT, ROADS, ARREARS, PENSIONS]);
  await pg.ops("insert into sla_policies (department_id, priority, sla_hours) select d.id, p.p::priority_level, p.h from departments d, (values ('urgent',48),('normal',120),('low',240)) p(p,h)");
  const people: [SessionUser, string, string | null, boolean][] = [
    [asha, "Asha Testwal", null, false], [ravi, "Ravi Testwal", null, false],
    [off014, "Officer Fourteen", "OFF-014", false], [off021, "Officer Twentyone", "OFF-021", false], [off015, "Officer Fifteen", "OFF-015", false],
    [sup02, "Supervisor Two", "SUP-02", false], [head01, "Head One", "SUP-01", true],
    [penOfficer, "Officer Seven", "OFF-007", false], [penSup, "Supervisor Six", "SUP-06", false], [penHead, "Head Five", "SUP-05", true],
    [admin, "Demo admin", null, false],
  ];
  for (const [u, name, pseudonym, head] of people) {
    await pg.ops("insert into profiles (id, role, display_name, pseudonym, department_id, is_head) values ($1, $2::user_role, $3, $4, $5, $6)", [u.id, u.role, name, pseudonym, u.departmentId, head]);
  }
  return pg;
}

export const travel = (pg: TestPg, hours: number) => pg.ops("update app_settings set clock_offset_seconds = clock_offset_seconds + $1", [Math.round(hours * 3600)]);

export const streetlight = {
  departmentId: ROADS, categoryId: STREETLIGHT, title: "Streetlight outside my gate is dead", zone: "Zone C" as const, priority: "normal" as const,
  description: "The streetlight near Lane 7 has been off for nine days and the lane is dark at night.", consent: { privacy: true as const, terms: true as const },
};
export const SPECIFIC = "Replaced the burnt driver on pole 4521 near Lane 7 on 12 March and tested the lamp at 19:30.";

const verdicts: Record<string, AuditResult> = {
  genuine: { verdict: "genuine", score: 86, reason_codes: ["SPECIFIC_ACTION"], rationale: "Names the pole, the part, the date and the test." },
  suspect: { verdict: "suspect", score: 41, reason_codes: ["NO_EVIDENCE"], rationale: "Claims a repair without a date or proof." },
};
/** A stand-in for the model at the network edge. "none" means the model gave no usable answer. */
export const auditor = (answer: "genuine" | "suspect" | "none", calls: unknown[] = []): AuditorDeps => ({
  model: "stub", useCache: true, dailyCap: 300, network: "test-net",
  ask: async (payload) => {
    calls.push(payload);
    const audit = verdicts[answer];
    return audit ? { value: audit, model: "stub", provider: "workers-ai", latencyMs: 5, inputTokens: 1, outputTokens: 1, neurons: 1, attempts: 1 } : null;
  },
});
