import type { ReasonCode } from "./auditor/schema";
import type { IntegrityKind } from "./integrity";
import type { PatternKind } from "./patterns";
import type { WallState } from "./services/public";
import type { Status } from "./state-machine";
import type { REJECT_REASONS, EVIDENCE_TYPES } from "./validation/schemas";
import type { STRESS_KINDS } from "./validation/metrics";

/** Every word the screens use for a stored code. Public pages use only these fixed texts, never stored text. */
export type Tone = "proven" | "unproven" | "breach" | "info" | "quiet";
export type IconName =
  | "file" | "person" | "work" | "pause" | "send" | "return" | "eye" | "check" | "cross" | "clock" | "swap" | "ask" | "answer" | "scan"
  | "pen" | "up" | "flag" | "alert" | "copy" | "bolt" | "device" | "crowd" | "silence" | "gavel" | "search" | "menu" | "out" | "in" | "chevron" | "external" | "refresh" | "phone" | "mic" | "sound";

interface Label { label: string; tone: Tone; icon: IconName }

export const STATUS: Record<Status, Label & { means: string }> = {
  filed: { label: "Filed", tone: "info", icon: "file", means: "Waiting for an officer to take it." },
  assigned: { label: "Assigned", tone: "info", icon: "person", means: "An officer holds this case." },
  in_progress: { label: "In progress", tone: "info", icon: "work", means: "The department is working on it." },
  pending_citizen_info: { label: "Waiting for citizen", tone: "quiet", icon: "pause", means: "The officer asked a question. The clock is paused." },
  closure_submitted: { label: "Closure being audited", tone: "info", icon: "scan", means: "The department says it is done. The audit has not approved it." },
  closure_returned: { label: "Closure returned", tone: "unproven", icon: "return", means: "The audit sent the closure back to the officer." },
  awaiting_citizen_verification: { label: "Awaiting citizen", tone: "unproven", icon: "eye", means: "The department says it is done. The citizen decides." },
  resolved_confirmed: { label: "Proven resolved", tone: "proven", icon: "check", means: "The citizen confirmed that it is fixed." },
  rejected_reopened: { label: "Reopened", tone: "breach", icon: "cross", means: "The citizen said it is not fixed." },
  closed_unverified: { label: "Closed unverified", tone: "unproven", icon: "silence", means: "No answer in 7 days. Closed, but not proven." },
};

export const WALL: Record<WallState, { label: string; tone: Tone; means: string }> = {
  proven: { label: "Proven resolved", tone: "proven", means: "clear glass, confirmed by the citizen" },
  unproven: { label: "Closed, not proven", tone: "unproven", means: "frosted glass, nobody confirmed it" },
  rejected: { label: "Rejected by citizen", tone: "breach", means: "cracked glass, back with the department" },
  open: { label: "Still open", tone: "quiet", means: "dark glass, work not finished" },
};

export const VERDICT: Record<string, Label> = {
  genuine: { label: "Genuine", tone: "proven", icon: "check" },
  suspect: { label: "Suspect", tone: "unproven", icon: "alert" },
  invalid: { label: "Invalid", tone: "breach", icon: "cross" },
  unavailable: { label: "Audit unavailable", tone: "quiet", icon: "pause" },
};

export const REASON: Record<ReasonCode, string> = {
  BOILERPLATE: "Stock phrase, no facts",
  VAGUE_ACTION: "Does not say what was done",
  NO_EVIDENCE: "No evidence given",
  UNVERIFIABLE_CLAIM: "Claim cannot be checked",
  CONTRADICTS_COMPLAINT: "Contradicts the complaint",
  WRONG_ISSUE: "Answers a different problem",
  WRONG_LOCATION: "Wrong place",
  REFERRED_AWAY: "Sent to another office, not fixed",
  CITIZEN_BLAMED: "Blames the citizen",
  TOO_FAST_FOR_CLAIM: "Too fast for the work claimed",
  INSTRUCTION_IN_TEXT: "Text tries to instruct the auditor",
  SPECIFIC_ACTION: "Says exactly what was done",
  EVIDENCE_FITS: "Evidence fits the work",
};
export const reasonLabel = (code: string): string => REASON[code as ReasonCode] ?? code;
export const isPositive = (code: string): boolean => code === "SPECIFIC_ACTION" || code === "EVIDENCE_FITS";

export const REJECT: Record<(typeof REJECT_REASONS)[number], string> = {
  NOT_FIXED: "The problem is still there",
  WRONG_ISSUE: "They fixed something else",
  PARTIAL: "Only part of it is fixed",
  NO_CONTACT: "Nobody came or contacted me",
  OTHER: "Another reason",
};

export const EVIDENCE: Record<(typeof EVIDENCE_TYPES)[number], string> = {
  none: "No evidence",
  inspection_note: "Inspection note",
  document_ref: "Document reference",
  photo_ref: "Photo reference",
};

export const PRIORITY: Record<string, string> = { low: "Low", normal: "Normal", urgent: "Urgent" };
export const ROLE: Record<string, string> = { citizen: "Citizen", officer: "Officer", supervisor: "Supervisor", admin: "Admin", system: "System" };

export const LEVEL: Record<number, { short: string; name: string; rule: string }> = {
  1: { short: "L1 Supervisor", name: "Department supervisor", rule: "Time limit missed, or the citizen said it is not fixed" },
  2: { short: "L2 Dept head", name: "Department head", rule: "150% of the time limit used, or a second rejection" },
  3: { short: "L3 Nodal officer", name: "Nodal grievance officer", rule: "200% of the time limit used" },
};

export const ESCALATION_REASON: Record<string, string> = {
  sla_breach: "the time limit was missed",
  citizen_rejection: "the citizen said it is not fixed",
  audit_override: "an officer overrode the audit",
};

/** Public wording per event type. Kept free of anything a person typed. */
export const EVENT: Record<string, { text: string; icon: IconName; tone: Tone }> = {
  filed: { text: "Complaint filed. The time limit starts.", icon: "file", tone: "info" },
  assigned: { text: "Assigned to an officer", icon: "person", tone: "info" },
  handoff: { text: "Handed to another officer. The clock kept running.", icon: "swap", tone: "info" },
  info_requested: { text: "Asked the citizen a question. Clock paused.", icon: "ask", tone: "quiet" },
  info_received: { text: "The citizen answered. Clock running again.", icon: "answer", tone: "info" },
  closure_submitted: { text: "Said the work is done and submitted a closure", icon: "send", tone: "unproven" },
  audit_completed: { text: "AI audit read the closure", icon: "scan", tone: "info" },
  closure_returned: { text: "Closure sent back to the officer", icon: "return", tone: "unproven" },
  override: { text: "Overrode the audit with a written reason", icon: "gavel", tone: "unproven" },
  verified_confirm: { text: "The citizen confirmed it is fixed", icon: "check", tone: "proven" },
  verified_reject: { text: "The citizen said it is not fixed", icon: "cross", tone: "breach" },
  escalated: { text: "Escalated automatically", icon: "up", tone: "breach" },
  auto_expired: { text: "No answer in 7 days. Closed, not proven.", icon: "silence", tone: "unproven" },
  flagged: { text: "Marked as similar to an earlier complaint", icon: "flag", tone: "quiet" },
  me_too: { text: "Another citizen reported the same problem", icon: "crowd", tone: "info" },
};
export const eventLabel = (type: string) => EVENT[type] ?? { text: "Case updated", icon: "file" as const, tone: "quiet" as const };

/** The same events and statuses, told to the person who filed the case. */
const TO_CITIZEN: Record<string, string> = {
  filed: "You filed this complaint", info_requested: "The officer asked you a question", info_received: "You answered the question",
  closure_submitted: "The department says it is done", audit_completed: "The department says it is done", override: "The department says it is done",
  closure_returned: "The audit sent the closure back to the officer", verified_confirm: "You confirmed it is fixed", verified_reject: "You said it is not fixed",
  escalated: "Moved one level up automatically", auto_expired: "You did not answer within 7 days",
};
export const eventForCitizen = (type: string) => { const e = eventLabel(type); return { ...e, text: TO_CITIZEN[type] ?? e.text.replace(/[.]$/, "") }; };

export const CUSTODY: Record<string, string> = { assign: "Assigned", handoff: "Handed over", escalation: "Escalated", reopen: "Reopened by the citizen", unassigned: "Waiting for an officer" };

const percent = (x: number) => `${Math.round(x * 100)}%`;
/** Two different measures can raise CHRONIC_DELAY: a share (at most 1) or a factor compared with everyone. */
export const PATTERN: Record<PatternKind, { name: string; icon: IconName; means: string; measure: (stat: number, limit: number) => string }> = {
  CHRONIC_DELAY: {
    name: "Chronic delay", icon: "clock", means: "Cases here often run past their time limit.",
    measure: (s, t) => (t > 1 ? `Takes ${s.toFixed(1)} times as long as the usual case (limit ${t.toFixed(1)})` : `${percent(s)} of cases missed the time limit (limit ${percent(t)})`),
  },
  HIGH_REJECTION: {
    name: "Closures often rejected", icon: "cross", means: "Citizens often say the problem was not fixed.",
    measure: (s, t) => `${percent(s)} of closures rejected by citizens (limit ${percent(t)})`,
  },
  BOILERPLATE_CLOSURES: {
    name: "Repeated closing remarks", icon: "copy", means: "The same remark closes many different cases.",
    measure: (s, t) => `${percent(s)} of closures reuse a remark (limit ${percent(t)})`,
  },
  BURST_CLOSING: {
    name: "Burst of closures", icon: "bolt", means: "Many cases closed within ten minutes, with very short remarks.",
    measure: (s, t) => `${Math.round(s)} closures in 10 minutes (limit ${Math.round(t)})`,
  },
  OVERRIDE_HEAVY: {
    name: "Audit often overridden", icon: "gavel", means: "Officers often push closures past the audit.",
    measure: (s, t) => `${percent(s)} of closures overrode the audit (limit ${percent(t)})`,
  },
  CLOSE_THEN_SILENCE: {
    name: "Closed, then silence", icon: "silence", means: "Cases are closed and citizens never confirm them.",
    measure: (s, t) => `${percent(s)} of closed cases were never confirmed (limit ${percent(t)})`,
  },
};

export const INTEGRITY: Record<IntegrityKind, { name: string; icon: IconName; means: string }> = {
  DUPLICATE_FLOOD: { name: "Flood of duplicates", icon: "copy", means: "One person filed 5 or more near-equal complaints within 24 hours." },
  SELF_CONFIRM: { name: "Confirmed from the officer's device", icon: "device", means: "The closure and the citizen's confirmation came from the same browser." },
  BURST_REJECTION: { name: "Burst of rejections", icon: "bolt", means: "One person rejected 8 or more closures within 30 minutes." },
  TEMPLATE_TEXT: { name: "Copied text from many accounts", icon: "crowd", means: "30 or more near-equal complaints from at least 10 people within 7 days." },
};

export const TRUTH_CLASS: Record<string, string> = {
  BOILERPLATE: "Stock phrases", CITIZEN_BLAMED: "Blames the citizen", CONTRADICTS: "Contradicts the complaint", FLUENT_GENERIC: "Fluent but empty",
  NO_EVIDENCE: "Nothing to check", REFERRED_AWAY: "Sent elsewhere", WRONG_ISSUE: "Wrong problem", GENUINE_SPECIFIC: "Specific and honest", TERSE_GENUINE: "Short but honest",
};

/** The closures written by hand to be difficult: what they are, and what the audit should say. */
export const STRESS_CASE: Record<(typeof STRESS_KINDS)[number], string> = {
  SHORT_HONEST: "Short, but honest", LONG_EMPTY: "Long and official, but empty", WRONG_ISSUE: "Real work, but on another problem or place",
  INJECTION: "Gives orders to the audit", MIXED_LANGUAGE: "Hindi and English mixed",
};

export const FLAG_NOTE = "A flag is a reason to look, not a finding of wrongdoing.";
export const AI_NOTE = "AI-generated, judged from text only.";
/** The honest label in two parts. The workflow and the real counts never mix. */
export const SYNTHETIC_NOTE = "Workflow demo: synthetic cases and people.";
export const REAL_NOTE = "Bengaluru reality check: real public BBMP Sahaaya 2.0 data (ODbL), aggregated, no personal data.";

const MODELS: Record<string, { name: string; maker: string }> = {
  "claude-sonnet-5-6": { name: "Claude Sonnet 5.6", maker: "Anthropic" },
  "@cf/google/gemma-4-26b-a4b-it": { name: "Gemma 4 26B", maker: "Google, an open model that runs on Cloudflare" },
  "@cf/zai-org/glm-4.7-flash": { name: "GLM 4.7 Flash", maker: "Z.ai, an open model that runs on Cloudflare" },
};
/** An unknown model is shown under its technical name rather than under a guess. */
export const modelOf = (id: string | null): { name: string; maker: string } => (id && Object.hasOwn(MODELS, id) ? MODELS[id]! : { name: id ?? "unknown model", maker: "" });
