import { withoutDay } from "../remark-dates";
import { scrubPII } from "../scrub";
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

/** Case numbers are not evidence, and masking them lets the same text be recognised in another case. Phone
 *  numbers and IDs that somebody typed are nobody's business, least of all a model's. */
const clean = (text: string): string => scrubPII(text.replace(/GW\/\d{4}\/[A-Z]{3}\/\d{6}/g, "[case number]"));

/** Exactly what the model sees. No citizen ids or officer ids, and no phone numbers, e-mail addresses or IDs. A
 *  name that somebody wrote into the text stays: we cannot tell it from other words. */
export const auditPayload = (i: AuditInput) => ({
  case: {
    department: i.department,
    category: i.category,
    title: scrubPII(i.title).slice(0, 120),
    description: scrubPII(i.description).slice(0, 1500),
    zone: i.zone,
    priority: i.priority,
    complaint_filed_to_closure_hours: Math.round(i.filedToClosureHours),
    sla_hours: i.slaHours,
    handoff_count: i.handoffCount,
    attempt: i.attempt,
    closure: {
      remark: clean(i.remark).slice(0, 2000),
      evidence_type: i.evidenceType,
      evidence_note: i.evidenceNote ? clean(i.evidenceNote).slice(0, 500) : null,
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
