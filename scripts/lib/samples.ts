/** Audit jobs for the texts offered in the demo forms: the sample complaints and every open seeded case. */
import { type AuditInput, auditHash } from "../../src/lib/auditor/input";
import { SAMPLES, type SampleRemark, withRef } from "../../src/lib/samples";
import { Rng } from "./rng";
import type { AuditJob, Played } from "./play";
import type { Plan } from "./plan";
import { DEPARTMENTS, SLA_HOURS } from "./reference";
import { closingText } from "./texts";

export interface DemoSample { complaintId: string; kind: "weak" | "specific"; text: SampleRemark }
export const OPEN = ["filed", "assigned", "in_progress", "pending_citizen_info", "closure_returned", "closure_submitted", "rejected_reopened"];
const RAISED = { low: "normal", normal: "urgent", urgent: "urgent" } as const;

/** One weak and one specific remark for every seeded case that is still open. The case number keeps
 *  them different from each other; the auditor sees it masked. */
export function openCaseSamples(plan: Plan, played: Played, refNo: string, reference: number): DemoSample[] {
  if (!OPEN.includes(played.status)) return [];
  const rng = new Rng(`sample:${plan.n}`);
  const make = (kind: DemoSample["kind"], quality: "NO_EVIDENCE" | "GENUINE_SPECIFIC"): DemoSample => {
    const t = closingText(rng, quality, plan.split, plan.scenario, plan.slots, reference);
    return { complaintId: played.id, kind, text: { remark: `${refNo}: ${t.remark}`, evidenceType: t.evidenceType as SampleRemark["evidenceType"], evidenceNote: t.evidenceNote ?? "" } };
  };
  return [make("weak", "NO_EVIDENCE"), make("specific", "GENUINE_SPECIFIC")];
}

const job = async (plan: Plan, input: Omit<AuditInput, "filedToClosureHours" | "handoffCount" | "attempt">): Promise<AuditJob> => {
  const full: AuditInput = { ...input, filedToClosureHours: input.slaHours * 0.5, handoffCount: 1, attempt: 1 };
  return { hash: await auditHash(full), input: full, labelled: false, plan };
};

/** The hash includes the priority, and a rejection raises it, so both are prepared. */
export async function sampleJobs(cases: { plan: Plan; played: Played; samples: DemoSample[] }[]): Promise<AuditJob[]> {
  const anyPlan = cases[0]!.plan;
  const jobs: Promise<AuditJob>[] = [];
  const name = (code: string) => DEPARTMENTS.find((d) => d.code === code)!.name;
  for (const s of SAMPLES) for (const priority of ["normal", "urgent"] as const) for (const r of [s.weak, s.specific, s.second]) {
    const t = withRef(r, `GW/2026/${s.deptCode}/000001`);
    jobs.push(job({ ...anyPlan, split: "dev" }, { department: name(s.deptCode), category: s.category, title: s.title, description: s.description, zone: s.zone, priority, slaHours: SLA_HOURS[priority], remark: t.remark, evidenceType: t.evidenceType, evidenceNote: t.evidenceNote || null }));
  }
  for (const { plan, played, samples } of cases) for (const s of samples) for (const priority of new Set([played.priority, RAISED[played.priority]])) {
    jobs.push(job(plan, { department: name(plan.dept), category: plan.category, title: plan.title, description: plan.description, zone: plan.zone, priority, slaHours: played.slaHours, remark: s.text.remark, evidenceType: s.text.evidenceType, evidenceNote: s.text.evidenceNote || null }));
  }
  return Promise.all(jobs);
}
