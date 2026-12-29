import { withoutDay } from "../remark-dates";
import { PROMPT_VERSION } from "./prompt";

export interface AuditInput {
  department: string;
  category: string;
  title: string;
  description: string;
  zone: string;
  priority: string;
  filedToClosureHours: number;
  slaHours: number;
  handoffCount: number;
  attempt: number;
  remark: string;
  evidenceType: string;
  evidenceNote: string | null;
}

/** Case numbers are not evidence, and masking them lets the same text be recognised in another case. */
const maskRefs = (text: string): string => text.replace(/GW\/\d{4}\/[A-Z]{3}\/\d{6}/g, "[case number]");

/** Exactly what the model sees. No names, emails, citizen ids or officer ids. */
export const auditPayload = (i: AuditInput) => ({
  case: {
    department: i.department,
    category: i.category,
    title: i.title.slice(0, 120),
    description: i.description.slice(0, 1500),
    zone: i.zone,
    priority: i.priority,
    complaint_filed_to_closure_hours: Math.round(i.filedToClosureHours),
    sla_hours: i.slaHours,
    handoff_count: i.handoffCount,
    attempt: i.attempt,
    closure: {
      remark: maskRefs(i.remark).slice(0, 2000),
      evidence_type: i.evidenceType,
      evidence_note: i.evidenceNote ? maskRefs(i.evidenceNote).slice(0, 500) : null,
    },
  },
});

/** Cache key: prompt version, complaint text and closure text. The clock fields (hours, hand-offs,
 *  attempt) and the day named in the remark are left out on purpose, because they differ on every run
 *  of the same demo case. */
export async function auditHash(i: AuditInput): Promise<string> {
  const { closure, ...complaint } = auditPayload(i).case;
  const text = withoutDay({ remark: closure.remark, evidenceNote: closure.evidence_note });
  const key = JSON.stringify([
    PROMPT_VERSION, complaint.department, complaint.category, complaint.title, complaint.description,
    complaint.zone, complaint.priority, text.remark, closure.evidence_type, text.evidenceNote,
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
