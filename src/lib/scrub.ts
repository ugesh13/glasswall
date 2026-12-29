/** Removes strings that look like personal identifiers. A safety net, not proof of anonymity. */
const RULES: readonly [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email removed]"],
  [/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[ID removed]"], // PAN-like
  [/(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g, "[ID removed]"], // Aadhaar-like, 12 digits
  [/(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, "[phone removed]"], // Indian mobile
  [/(?<!\d)\d{10,}(?!\d)/g, "[number removed]"], // any other long run: accounts, pension IDs
];

export const scrubPII = (text: string): string => RULES.reduce((out, [pattern, label]) => out.replace(pattern, label), text);

export const containsPII = (text: string): boolean => scrubPII(text) !== text;
