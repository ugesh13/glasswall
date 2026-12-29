/** Plans + saved audits -> the finished dataset. Same input, same output, every time. */
import { precheck } from "../../src/lib/auditor/prechecks";
import type { AuditResult } from "../../src/lib/auditor/schema";
import { AuditStore } from "./audit-store";
import { type AuditJob, type ClosureRow, play, type Played } from "./play";
import { buildPlans, type Plan, REFERENCE_AT } from "./plan";
import { citizen, STAFF } from "./reference";
import { type DemoSample, OPEN, openCaseSamples, sampleJobs } from "./samples";

export interface Row { plan: Plan; played: Played; refNo: string; samples: DemoSample[] }
export interface Dataset { rows: Row[]; missing: AuditJob[] }

export async function buildDataset(stores: { dev: AuditStore; test: AuditStore }): Promise<Dataset> {
  const lookup = (job: AuditJob): AuditResult | undefined => stores.dev.answers.get(job.hash)?.audit ?? stores.test.answers.get(job.hash)?.audit ?? undefined;
  const plans = buildPlans();
  const playAll = async () => {
    const missing: AuditJob[] = [];
    const played = await Promise.all(plans.map((p) => play(p, REFERENCE_AT, lookup, missing)));
    return { missing, played };
  };
  castPersonas(plans, (await playAll()).played);
  const { played, missing } = await playAll();

  // Reference numbers follow the filing time, like in a real register.
  const order = plans.map((plan, i) => ({ plan, played: played[i]! })).sort((a, b) => a.played.filedAt - b.played.filedAt || a.plan.n - b.plan.n);
  const rows = order.map(({ plan, played: p }, i): Row => {
    const refNo = `GW/2026/${plan.dept}/${String(i + 1).padStart(6, "0")}`;
    for (const e of p.escalations) e.notice = e.notice.replace(/GW\/\d{4}\/[A-Z]{3}\/\d{6}/, refNo);
    return { plan, played: p, refNo, samples: openCaseSamples(plan, p, refNo, REFERENCE_AT) };
  });
  applyPrechecks(rows);
  missing.push(...(await sampleJobs(rows)).filter((j) => !lookup(j)));
  // "Asked, but no usable answer" is an answer too: it stays "unavailable" and is not asked again.
  const asked = (j: AuditJob) => stores.dev.answers.has(j.hash) || stores.test.answers.has(j.hash);
  const unique = new Map(missing.filter((j) => !asked(j)).map((j) => [j.hash, j]));
  for (const j of missing) if (j.labelled && !asked(j)) unique.set(j.hash, j); // a labelled closure is never hidden by a sample
  return { rows, missing: [...unique.values()] };
}

/** Gives the people a judge can sign in as a useful mix of open cases. Who a case belongs to does not
 *  change its history, so only names are swapped here. */
function castPersonas(plans: Plan[], played: Played[]): void {
  const free = (dept: string | null, status: string) => plans.filter((p, i) => played[i]!.status === status && !p.manipulation && !p.edge && (dept === null || p.dept === dept) && !taken.has(p.n));
  const taken = new Set<number>();
  const take = (dept: string | null, status: string, count: number, change: (p: Plan) => void) => free(dept, status).slice(0, count).forEach((p) => { taken.add(p.n); change(p); });
  const asha = citizen("Asha Testwal"), ravi = citizen("Ravi Testwal");
  take(null, "awaiting_citizen_verification", 3, (p) => { p.citizen = asha; });
  take(null, "awaiting_citizen_verification", 2, (p) => { p.citizen = ravi; });
  take(null, "pending_citizen_info", 1, (p) => { p.citizen = asha; });
  const officer = (name: string) => STAFF.find((s) => s.pseudonym === name)!;
  for (const [name, count] of [["OFF-014", 3], ["OFF-021", 2]] as const) for (const status of ["assigned", "closure_returned"]) {
    take("ROA", status, count, (p) => { if (p.handoff?.to !== officer(name)) p.officer = officer(name); });
  }
}

/** The word-for-word duplicate check of the live site, applied in time order (docs/AUDITOR.md C5). It
 *  replaces the model's answer only where both say "return it", so histories stay valid. */
function applyPrechecks(rows: Row[]): void {
  const closures: { c: ClosureRow; played: Played }[] = rows.flatMap(({ played }) => played.closures.map((c) => ({ c, played }))).sort((a, b) => a.c.at - b.c.at);
  closures.forEach(({ c, played }, i) => {
    const early = precheck(c.text.remark, closures.slice(Math.max(0, i - 100), i).map((x) => x.c.text.remark));
    if (!early || !c.audit || c.audit.verdict === "genuine") return;
    c.audit = { ...early, hash: c.audit.hash, at: c.audit.at, precheck: true };
    const event = played.events.find((e) => e.event_type === "audit_completed" && e.at === c.audit!.at);
    if (event) event.payload = { verdict: early.verdict, score: early.score, reasonCodes: early.reason_codes, source: "precheck" };
  });
}

export const isOpen = (r: Row): boolean => OPEN.includes(r.played.status);
