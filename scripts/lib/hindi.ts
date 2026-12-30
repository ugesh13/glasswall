import { SAMPLE } from "../../src/lib/voice/device-check";
import { TEXTS } from "../../src/lib/voice/say";

/** What stands in a sentence where a number, a name or a remark comes in. */
const BLANKS = ["{1}", "{2}"];
type Text = string | ((...a: string[]) => string);
const written = (text: Text): string => (typeof text === "string" ? text : text(...BLANKS)).replaceAll("|", "\\|");

/** Every Hindi sentence of the helpline beside its English one, for a native speaker to check. */
export function hindiReview(): string {
  const { en, hi } = TEXTS;
  const rows = (Object.keys(en) as (keyof typeof en)[]).map((id) => `| ${id} | ${written(en[id])} | ${written(hi[id])} | | |`);
  return `# Hindi sentences of the helpline: please check

*(Made by \`pnpm hindi\` from \`src/lib/voice/say.ts\`. Do not edit the texts here. Write only in the last two columns.)*

**Nobody who speaks Hindi as a first language has read these ${rows.length + 1} sentences yet.** Until that has happened, the page \`/call\` says so, and the demo uses English.

What to do, about 15 minutes:

1. Read each Hindi sentence aloud. It is spoken to a caller, so it must sound natural and polite.
2. Write "ok" in the fourth column, or a better sentence in the fifth.
3. \`{1}\` and \`{2}\` stand for a number, a name or a remark. They must stay in the sentence.
4. The names of the problems ("Pothole") and the reply of the department stay in English. Is that clear enough for a caller?
5. Somebody copies the corrections into \`src/lib/voice/say.ts\`, runs \`pnpm hindi\` and \`pnpm test\`, and then sets \`VOICE_HI_REVIEWED\` to \`true\` in \`wrangler.jsonc\`.

Checked by: ______________________  Date: ______________

| id | English | Hindi | ok? | fix |
|---|---|---|---|---|
${rows.join("\n")}
| sample (page /call/check) | ${SAMPLE.en} | ${SAMPLE.hi} | | |
`;
}
