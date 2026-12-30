/** Also the digits of Hindi and Kannada. "~" stands for them in the rules below. */
const rule = (pattern: string, flags = "g"): RegExp => new RegExp(pattern.replaceAll("~", "[0-9०-९೦-೯]"), flags);
/** People write a mobile number in many groups. Only these count: any grouping would swallow "pole 7521, 12 2026". */
const MOBILE = ["~{4}#~{5}", "~{2}#~{3}#~{4}", "~{3}#~{3}#~{3}", "~{3}#~{6}", "~{2}#~{7}", "~#~{4}#~{4}", "~#~{8}"].map((g) => g.replaceAll("#", "[\\s.-]?")).join("|");
const STATES = "AN|AP|AR|AS|BR|CG|CH|DD|DL|GA|GJ|HP|HR|JH|JK|KA|KL|LA|LD|MH|ML|MN|MP|MZ|NL|OD|PB|PY|RJ|SK|TG|TN|TR|TS|UK|UP|WB";

/** Removes strings that look like personal identifiers. A safety net, not proof of anonymity: it does not know
 *  names or addresses. The order matters: "9876543210@ybl" is one payment ID, not a phone number and a rest. */
const RULES: readonly [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email removed]"],
  [/[\w.-]{2,}@[a-z][a-z0-9]+\b/gi, "[payment ID removed]"], // UPI
  [/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[ID removed]"], // PAN
  [/\b[A-Z]{3}\d{7}\b/gi, "[ID removed]"], // voter ID
  [/\b[A-PR-WY][1-9]\d{6}\b/g, "[ID removed]"], // passport
  [new RegExp(`\\b(?:${STATES})[\\s-]?\\d{1,2}[\\s-]?[A-Z]{1,3}[\\s-]?\\d{4}\\b`, "gi"), "[vehicle removed]"],
  [rule("(?<!~)~{4}(?:[\\s-]?~{4}){2,3}(?!~)"), "[ID removed]"], // Aadhaar with 12 digits, cards and virtual IDs with 16
  [rule(`(?<!~)(?:(?:\\+|00)?(?:91|९१|೯೧)[\\s.-]?|[0०೦])?[6-9६-९೬-೯](?:${MOBILE})(?!~)`), "[phone removed]"],
  [rule("(?<!~|~[/.-]|[A-Za-z]-?)(?:(?:\\+|00)?91[\\s-]?|0)[1-8]~{1,3}[\\s-]?~{3,4}[\\s-]?~{3,4}(?!~)"), "[phone removed]"], // landline with its code
  [rule("(?<!~)~{10,}(?!~)"), "[number removed]"], // any other long run: accounts, pension IDs
];

export const scrubPII = (text: string): string => RULES.reduce((out, [pattern, label]) => out.replace(pattern, label), text);

export const containsPII = (text: string): boolean => scrubPII(text) !== text;
