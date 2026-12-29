/** Shape of the files in data/remarks/. */
import { z } from "zod";

const Closure = z.object({ remark: z.string(), evidence_type: z.enum(["none", "inspection_note", "document_ref", "photo_ref"]), evidence_note: z.string().nullable() });
const Scenario = z.object({
  title: z.string(), description: z.string(), genuine: z.array(Closure).length(2), terse: Closure,
  no_evidence: z.string(), wrong_issue: z.string(), referred_away: z.string(), citizen_blamed: z.string(), contradicts: z.string(), ambiguous: z.string(),
});
export const CategoryText = z.object({ scenarios: z.array(Scenario).length(12) });
export const GenericText = z.object({ boilerplate: z.array(z.string()).length(36), fluent_generic: z.array(z.string()).length(45), injection: z.array(z.string()).length(20) });
