import type { Corporation } from "./wards";

/** Who is responsible for a case, from the office directory. Pure: the rows come from the database. */
export interface Office {
  id: string; corporation: Corporation | null; ward_codes: string[]; dept_code: string | null;
  role: "helpline" | "ward_office" | "zonal_office" | "commissioner" | "chief_commissioner";
  name: string; public_phone: string | null; public_email: string | null; note: string | null; source_url: string; retrieved_on: string; verified: boolean;
}
export interface Place { deptCode: string; category: string; wardCode: string | null; corporation: Corporation | null; level: number }

/** Why the answer is less exact than one would like. The screen says it in words. */
export type Fallback = "no_ward" | "no_public_number" | "not_verified" | "unknown";
export interface Responsible {
  officeId: string | null; name: string; phone: string | null; email: string | null; note: string | null; sourceUrl: string | null; checkedOn: string | null;
  fallback: Fallback | null;
  /** The line to call when the office itself has no public number. */
  helpline: { name: string; phone: string } | null;
}

/** Work of the city corporations. Everything else belongs to a board, a company or a national service. */
const CITY = new Set(["ROA", "HEA"]);
const CITY_CATEGORIES = new Set(["Garbage not collected"]);
/** The ladder of the case, seen from outside: near offices first, the chief commissioner at the top. */
const ROLES: Record<number, Office["role"][]> = { 1: ["ward_office", "zonal_office", "commissioner"], 2: ["zonal_office", "commissioner"], 3: ["chief_commissioner"] };

const NOBODY: Responsible = { officeId: null, name: "No office on record", phone: null, email: null, note: null, sourceUrl: null, checkedOn: null, fallback: "unknown", helpline: null };

export function pickOffice(offices: readonly Office[], p: Place): Responsible {
  const answer = (o: Office, fallback: Fallback | null, helpline: Office | undefined): Responsible => ({
    officeId: o.id, name: o.name, note: o.note, sourceUrl: o.source_url, checkedOn: o.retrieved_on, fallback,
    // A contact that nobody has seen on an official page is never shown.
    phone: o.verified ? o.public_phone : null, email: o.verified ? o.public_email : null,
    helpline: helpline?.public_phone && helpline.id !== o.id ? { name: helpline.name, phone: helpline.public_phone } : null,
  });

  if (!CITY.has(p.deptCode) && !CITY_CATEGORIES.has(p.category)) {
    const own = offices.filter((o) => o.dept_code === p.deptCode);
    const good = own.find((o) => o.verified) ?? own[0];
    return good ? answer(good, good.verified ? (good.public_phone ? null : "no_public_number") : "not_verified", undefined) : NOBODY;
  }
  const city = offices.filter((o) => o.dept_code === null && o.verified);
  const helpline = city.find((o) => o.role === "helpline");
  const fits = (o: Office) => (o.corporation === null || o.corporation === p.corporation) && (o.ward_codes.length === 0 || (p.wardCode !== null && o.ward_codes.includes(p.wardCode)));
  for (const role of ROLES[Math.max(1, Math.min(3, p.level))]!) {
    const office = city.find((o) => o.role === role && fits(o));
    if (office) return answer(office, office.public_phone ? null : "no_public_number", helpline);
  }
  return helpline ? answer(helpline, "no_ward", undefined) : NOBODY;
}

export const FALLBACK_TEXT: Record<Fallback, string> = {
  no_ward: "We do not know the ward, so this is the line for the whole city.",
  no_public_number: "No public number found for this office. Use the helpline.",
  not_verified: "We could not check the number of this service on an official page, so we do not show one.",
  unknown: "We have no office on record for this department.",
};
