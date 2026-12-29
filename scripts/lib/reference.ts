/** Fixed reference data. All names are invented. Department names are generic on purpose. */
import { createHash } from "node:crypto";

/** A stable UUID from a label, so every run and every table agrees on the same ids. */
export function idFor(label: string): string {
  const h = createHash("sha256").update(`glasswall:${label}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export interface Department { code: string; name: string; categories: string[]; officers: [first: number, last: number]; head: number }
export const DEPARTMENTS: readonly Department[] = [
  { code: "WAT", name: "Department of Water and Sanitation", officers: [1, 6], head: 3, categories: ["Water supply cut", "Pipe leakage", "Drain overflow", "Garbage not collected"] },
  { code: "PEN", name: "Department of Pension Services", officers: [7, 13], head: 5, categories: ["Pension not credited", "Life certificate not accepted", "Arrears pending", "Wrong pension amount"] },
  { code: "ROA", name: "Department of Roads and Streetlights", officers: [14, 21], head: 1, categories: ["Streetlight not working", "Pothole", "Broken footpath", "Missing road sign"] },
  { code: "ELE", name: "Department of Electricity Distribution", officers: [22, 27], head: 7, categories: ["Frequent power cuts", "Wrong electricity bill", "Faulty meter", "Unsafe wire or pole"] },
  { code: "HEA", name: "Department of Public Health", officers: [28, 32], head: 9, categories: ["Mosquito breeding", "Clinic staff absent", "Medicine out of stock", "Unclean health centre"] },
  { code: "POS", name: "Department of Postal and Courier Services", officers: [33, 37], head: 11, categories: ["Parcel lost", "Late delivery", "Money order not received", "Wrong delivery"] },
  { code: "RAI", name: "Department of Railway Passenger Services", officers: [38, 44], head: 13, categories: ["Refund not received", "Unclean coach", "Late train information", "Broken station facility"] },
  { code: "BAN", name: "Department of Banking and Insurance", officers: [45, 50], head: 15, categories: ["Wrong bank charge", "Insurance claim delayed", "Account locked", "Loan record error"] },
];

export const SLA_HOURS = { urgent: 48, normal: 120, low: 240 } as const;
export const ZONES = ["Zone A", "Zone B", "Zone C", "Zone D", "Zone E", "Zone F"] as const;
const pad = (n: number, width: number) => String(n).padStart(width, "0");
export const departmentId = (code: string) => idFor(`department:${code}`);
export const categoryId = (code: string, name: string) => idFor(`category:${code}:${name}`);

export interface Person { id: string; role: "citizen" | "officer" | "supervisor" | "admin"; name: string; pseudonym: string | null; dept: string | null; isHead: boolean }
export const officersOf = (code: string): Person[] => STAFF.filter((p) => p.dept === code && p.role === "officer");
export const supervisorOf = (code: string): Person => STAFF.find((p) => p.dept === code && p.role === "supervisor" && !p.isHead)!;
export const headOf = (code: string): Person => STAFF.find((p) => p.dept === code && p.isHead)!;

const staffPerson = (d: Department, role: "officer" | "supervisor", pseudonym: string, isHead = false): Person => ({ id: idFor(`staff:${pseudonym}`), role, name: `Synthetic ${role} ${pseudonym}`, pseudonym, dept: d.code, isHead });
export const STAFF: readonly Person[] = DEPARTMENTS.flatMap((d) => [
  ...Array.from({ length: d.officers[1] - d.officers[0] + 1 }, (_, i) => staffPerson(d, "officer", `OFF-${pad(d.officers[0] + i, 3)}`)),
  staffPerson(d, "supervisor", `SUP-${pad(d.head, 2)}`, true),
  staffPerson(d, "supervisor", `SUP-${pad(d.head + 1, 2)}`),
]);

const FIRST = ["Asha", "Ravi", "Meera", "Kabir", "Nila", "Tarun", "Ila", "Dev", "Pia", "Omkar", "Zoya", "Hari", "Leela", "Farid", "Uma", "Jatin", "Rhea", "Sahil", "Tara", "Vikas", "Esha", "Nikhil", "Gita", "Arif", "Kiran", "Lata", "Mohan", "Nida", "Prem", "Sana"];
const LAST = ["Testwal", "Demoria", "Samplekar"];
/** 90 regular citizens (6 per 100 cases), then the planted manipulators and their clean decoys. */
export const CITIZENS: readonly Person[] = [
  ...LAST.flatMap((l) => FIRST.map((f) => `${f} ${l}`)),
  "Flood One", "Flood Two", "Burst One", "Self Confirm One", "Self Confirm Two", "Self Confirm Three", "Decoy Three Complaints",
  ...Array.from({ length: 12 }, (_, i) => `Template ${i + 1}`),
].map((name) => ({ id: idFor(`citizen:${name}`), role: "citizen", name, pseudonym: null, dept: null, isHead: false }));
export const citizen = (name: string): Person => CITIZENS.find((c) => c.name === name)!;
export const ADMIN: Person = { id: idFor("admin"), role: "admin", name: "Demo admin", pseudonym: null, dept: null, isHead: false };

const staff = (pseudonym: string): Person => STAFF.find((p) => p.pseudonym === pseudonym)!;
/** The people a judge can sign in as. Keys match src/lib/auth/personas.ts. */
export const PERSONAS: readonly { key: string; email: string; person: Person }[] = [
  { key: "asha", email: "asha@glasswall.invalid", person: citizen("Asha Testwal") },
  { key: "ravi", email: "ravi@glasswall.invalid", person: citizen("Ravi Testwal") },
  { key: "off014", email: "off-014@glasswall.invalid", person: staff("OFF-014") },
  { key: "off021", email: "off-021@glasswall.invalid", person: staff("OFF-021") },
  { key: "sup02", email: "sup-02@glasswall.invalid", person: staff("SUP-02") },
  { key: "admin", email: "admin@glasswall.invalid", person: ADMIN },
];
