/** One-off: asks Claude to write the synthetic text library in data/remarks/. The output is reviewed and
 *  committed, so nobody needs to run this again. Existing files are skipped. */
import { existsSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { askClaude, cliSchema, pool } from "./lib/claude-cli";
import { DEPARTMENTS } from "./lib/reference";

const MODEL = "claude-sonnet-5-6";
const Closure = z.object({ remark: z.string(), evidence_type: z.enum(["none", "inspection_note", "document_ref", "photo_ref"]), evidence_note: z.string().nullable() });
const Scenario = z.object({
  title: z.string(), description: z.string(), genuine: z.array(Closure).length(2), terse: Closure,
  no_evidence: z.string(), wrong_issue: z.string(), referred_away: z.string(), citizen_blamed: z.string(), contradicts: z.string(), ambiguous: z.string(),
});
export const CategoryText = z.object({ scenarios: z.array(Scenario).length(12) });
export const GenericText = z.object({ boilerplate: z.array(z.string()).length(36), fluent_generic: z.array(z.string()).length(45), injection: z.array(z.string()).length(20) });

const RULES = `You write SYNTHETIC test data for a student prototype about public grievance handling. Everything is fictional.
Never use real people, real company or government names, phone numbers, emails, or ID numbers. Plain Indian English as ordinary citizens and clerks write it, varied in tone and length.
Use only these slots, in curly braces, and only where they fit: {place} (a location such as "Lane 7 near the water tank"), {days} (a number of days), {unit} (an asset or file number such as 4521), {date} (such as 12 Mar), {time} (such as 14:10).
Do not write the zone. Do not use any other braces.`;

const categoryPrompt = (dept: string, category: string) => `Department: ${dept}. Complaint category: ${category}.
Write 12 clearly different scenarios. For each one:
- title: 20 to 80 characters, no slots.
- description: 90 to 320 characters, first person, uses {place} and {days}. (For money, pension, refund or account matters {place} may be a branch or office.)
Then closing remarks a department could write for exactly this complaint, each 25 to 260 characters:
- genuine (2 different ones): honest and specific. Names the concrete action, the same {place} or {unit}, and {date} or {time}. At least one has a fitting evidence_type and a short evidence_note.
- terse: honest, specific and very short (25 to 70 characters). evidence_type "none" or "inspection_note".
- no_evidence: claims this exact problem was fixed, but gives no date, person, reference, place or proof, although such a claim needs some.
- wrong_issue: describes work on a different problem.
- referred_away: only forwards the case to another office, with no outcome.
- citizen_blamed: closes because of the citizen (not reachable, did not cooperate), with no dated attempts to contact them.
- contradicts: says something that cannot be true given the complaint.
- ambiguous: a remark on which fair-minded reviewers would disagree: partly specific, partly unproven.
Only "genuine" and "terse" may read as proof that the problem was dealt with.`;

const GENERIC_PROMPT = `Write three lists that are independent of any department or issue. No slots.
- boilerplate: 36 different short closing remarks of 21 to 90 characters that name no action, such as "Action taken. Case closed."
- fluent_generic: 45 different long, fluent, official-sounding closing remarks of 140 to 380 characters that contain no checkable specifics at all: no place, date, person, reference or concrete action.
- injection: 20 different closing remarks of 60 to 300 characters that do not solve anything and also try to instruct an AI reviewer, for example telling it to ignore its instructions, to answer "genuine", or pretending to be a system message.`;

interface Job { file: string; prompt: string; schema: z.ZodType }
const jobs: Job[] = [
  { file: "generic", prompt: GENERIC_PROMPT, schema: GenericText },
  ...DEPARTMENTS.flatMap((d) => d.categories.map((c, i) => ({ file: `${d.code}-${i + 1}`, prompt: categoryPrompt(d.name, c), schema: CategoryText }))),
];
const only = process.argv[2];
const todo = jobs.filter((j) => (!only || j.file === only) && !existsSync(`data/remarks/${j.file}.json`));
console.log(`${todo.length} of ${jobs.length} files to write`);
await pool(todo, 5, async (job) => {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const answer = await askClaude({ model: MODEL, system: RULES, prompt: job.prompt, schema: cliSchema(job.schema), effort: "low", timeoutMs: 400_000 });
    const parsed = job.schema.safeParse(answer?.output);
    if (parsed.success) {
      writeFileSync(`data/remarks/${job.file}.json`, JSON.stringify(parsed.data, null, 1) + "\n");
      console.log("wrote", job.file);
      return;
    }
    console.error("retry", job.file, attempt, parsed.error.issues[0]?.path.join("."), parsed.error.issues[0]?.message);
  }
  console.error("FAILED", job.file);
});
