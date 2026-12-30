import type { Ms } from "../clock";
import { escalationReasonText, type EscalationLevel, type EscalationReason, LEVEL_NAMES } from "../escalation";
import { formatDate, formatSpan, refSlug } from "../format";

/** A ready e-mail about one escalation. Fixed wording and facts of the case: no name, no phone number and no
 *  word that the citizen wrote. The website address is added when the text is shown, see `withAddress`. */
export interface EmailFacts {
  refNo: string; department: string; category: string; ward: string | null; officeName: string;
  level: EscalationLevel; reason: EscalationReason; at: Ms; filedAt: Ms; openMs: Ms; limitMs: Ms;
  /** When the department last said that the work is done, and what the citizen answered to that. */
  claimedAt: Ms | null; returned: boolean; answer: "confirm" | "reject" | null; meToo: number;
}

const ANSWER = { confirm: "The citizen confirmed the fix, and later reported that the problem is back.", reject: "The citizen answered: it is not fixed." } as const;

export function escalationEmail(f: EmailFacts): { subject: string; body: string } {
  const lines = [
    "This is a message of the Glass Wall prototype. The case is synthetic.",
    "",
    `To: ${f.officeName}`,
    "",
    `Case ${f.refNo} was escalated to the ${LEVEL_NAMES[f.level].toLowerCase()} on ${formatDate(f.at)}, because ${escalationReasonText(f.reason)}.`,
    "",
    `Department: ${f.department}`,
    `Problem: ${f.category}`,
    `Ward: ${f.ward ?? "not known"}`,
    `Filed: ${formatDate(f.filedAt)}`,
    `Open for: ${formatSpan(f.openMs)}. Time limit: ${formatSpan(f.limitMs)}.`,
    `What the department says: ${f.claimedAt === null ? "no closure yet" : `the work is done (${formatDate(f.claimedAt)})${f.returned ? ", but the audit sent this closure back" : ""}`}`,
    `What the citizen says: ${f.answer === null ? "no answer yet" : ANSWER[f.answer]}`,
    ...(f.meToo > 0 ? [`Other citizens who reported the same: ${f.meToo}`] : []),
    "",
    "Please look into the case and answer in the system.",
    "Public record, without personal data:",
    `/case/${refSlug(f.refNo)}`,
  ];
  return { subject: `${f.refNo}: ${f.category}, escalated to level ${f.level}`, body: lines.join("\n") };
}

/** Local tests and the live site share one database, so the address of the site is not stored. */
export const withAddress = (body: string, site: string): string => body.replace(/^\/case\//m, `${site.replace(/\/$/, "")}/case/`);
