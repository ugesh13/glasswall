import { z } from "zod";
import { STATUSES } from "../state-machine";

export const ZONES = ["Zone A", "Zone B", "Zone C", "Zone D", "Zone E", "Zone F"] as const;
export const PRIORITIES = ["low", "normal", "urgent"] as const;
export const EVIDENCE_TYPES = ["none", "inspection_note", "document_ref", "photo_ref"] as const;
export const REJECT_REASONS = ["NOT_FIXED", "WRONG_ISSUE", "PARTIAL", "NO_CONTACT", "OTHER"] as const;
export const CONSENT_VERSION = "2026-12-31";

const text = (min: number, max: number, what: string) =>
  z.string().trim().min(min, `${what} needs at least ${min} characters`).max(max, `${what} can be at most ${max} characters`);

export const FileComplaint = z
  .object({
    departmentId: z.uuid("Choose a department"),
    categoryId: z.uuid("Choose a category"),
    title: text(5, 120, "The title"),
    description: text(20, 1500, "The description"),
    zone: z.enum(ZONES, "Choose a zone"),
    priority: z.enum(PRIORITIES),
    urgentReason: text(10, 200, "The reason for urgency").optional(),
    consent: z.object({ privacy: z.literal(true), terms: z.literal(true) }).strict(),
    /** Ward or area in the person's own words. It decides which office is shown, and is never public. */
    locality: z.string().trim().max(120, "The place can be at most 120 characters").optional(),
    fileAnyway: z.boolean().optional(),
    /** Add me to the case that somebody else has filed, instead of filing a second one. */
    join: z.boolean().optional(),
  })
  .strict()
  .refine((c) => c.priority !== "urgent" || c.urgentReason !== undefined, { path: ["urgentReason"], message: "Say in one line why this is urgent" });
export type FileComplaintInput = z.infer<typeof FileComplaint>;

export const Assign = z.object({ officerId: z.uuid().optional() }).strict();
export const Handoff = z.object({ toOfficerId: z.uuid("Choose an officer"), reason: text(10, 500, "The reason") }).strict();
export const InfoRequest = z.object({ question: text(10, 500, "The question") }).strict();
export const InfoResponse = z.object({ text: text(2, 1000, "The answer") }).strict();
export const SubmitClosure = z
  .object({ remark: text(20, 2000, "The remark"), evidenceType: z.enum(EVIDENCE_TYPES), evidenceNote: z.string().trim().max(500).optional() })
  .strict();
export type SubmitClosureInput = z.infer<typeof SubmitClosure>;
export const Override = z.object({ justification: text(30, 1000, "The justification") }).strict();
export const Verify = z
  .object({ decision: z.enum(["confirm", "reject"]), reasonCode: z.enum(REJECT_REASONS).optional(), comment: z.string().trim().max(500).optional() })
  .strict()
  .refine((v) => v.decision === "confirm" || v.reasonCode !== undefined, { path: ["reasonCode"], message: "Choose a reason" });
export type VerifyInput = z.infer<typeof Verify>;
export const Reopen = z.object({ reasonCode: z.enum(REJECT_REASONS), comment: z.string().trim().max(500).optional() }).strict();
export const AdvanceClock = z.union([
  z.object({ days: z.union([z.literal(1), z.literal(4), z.literal(15)]) }).strict(),
  z.object({ reset: z.literal(true) }).strict(),
]);
export const Reset = z.object({ confirm: z.literal("RESET") }).strict();
export const DeleteMe = z.object({ confirm: z.literal("DELETE") }).strict();
export const StartCall = z.object({ lang: z.enum(["en", "hi"]), token: z.string().max(4096).optional() }).strict();
export const CallTurn = z.object({ turn: z.number().int().min(0).max(200), text: z.string().trim().min(1, "Say or type an answer").max(600, "An answer can be at most 600 characters") }).strict();
export const FlagDecision = z.object({ status: z.enum(["dismissed", "confirmed"]) }).strict();

export const Uuid = z.uuid();
export const DeptCode = z.string().regex(/^[A-Z]{3}$/);
/** Accepts GW/2026/ROA/000123 and the link-friendly GW-2026-ROA-000123. */
export const RefNo = z.string().trim().toUpperCase().transform((r) => r.replace(/-/g, "/")).pipe(z.string().regex(/^GW\/\d{4}\/[A-Z]{3}\/\d{6}$/));
export const DateRange = z.object({ from: z.iso.date().optional(), to: z.iso.date().optional() }).strict();
export const FlagFilter = z.object({ status: z.enum(["open", "dismissed", "confirmed"]).optional() }).strict();
export const PublicFilter = z.object({ dept: DeptCode.optional(), status: z.enum(STATUSES).optional(), cursor: z.string().max(10).optional() }).strict();
