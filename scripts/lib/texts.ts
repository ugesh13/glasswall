/** The reviewed text library in data/remarks/, with its slots filled in. */
import { readFileSync } from "node:fs";
import { z } from "zod";
import { CategoryText, GenericText } from "../gen-text-schema";
import type { Rng } from "./rng";
import { DEPARTMENTS } from "./reference";

export const QUALITIES = ["GENUINE_SPECIFIC", "TERSE_GENUINE", "BOILERPLATE", "FLUENT_GENERIC", "NO_EVIDENCE", "WRONG_ISSUE", "REFERRED_AWAY", "CITIZEN_BLAMED", "CONTRADICTS", "AMBIGUOUS"] as const;
export type Quality = (typeof QUALITIES)[number];
export type Split = "dev" | "test";
/** null = reasonable people could disagree, so it is left out of precision and recall. */
export const isFake = (q: Quality): boolean | null => (q === "AMBIGUOUS" ? null : q !== "GENUINE_SPECIFIC" && q !== "TERSE_GENUINE");

const read = <T>(file: string, schema: z.ZodType<T>): T => schema.parse(JSON.parse(readFileSync(`data/remarks/${file}.json`, "utf8")));
export const generic = read("generic", GenericText);
const library = new Map(DEPARTMENTS.flatMap((d) => d.categories.map((c, i) => [`${d.code}:${c}`, read(`${d.code}-${i + 1}`, CategoryText).scenarios] as const)));
export type Scenario = z.infer<typeof CategoryText>["scenarios"][number];
export const scenarioOf = (dept: string, category: string, index: number): Scenario => library.get(`${dept}:${category}`)![index]!;

/** Whole text families belong to one split, so test texts are never near-copies of dev texts. */
const TEST_SCENARIOS = [2, 6, 10];
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
export const scenarioPool = (split: Split): number[] => (split === "test" ? TEST_SCENARIOS : range(0, 12).filter((i) => !TEST_SCENARIOS.includes(i)));
const boilerplatePool = (split: Split) => (split === "test" ? generic.boilerplate.slice(27) : generic.boilerplate.slice(0, 27));
const fluentPool = (split: Split) => (split === "test" ? generic.fluent_generic.slice(35) : generic.fluent_generic.slice(0, 35));
const FLUENT_TAILS: Record<Split, string[]> = {
  dev: ["", " This issues with the approval of the competent authority.", " All concerned have been informed accordingly.", " The file is accordingly closed at this level.", " Suitable instructions stand issued."],
  test: ["", " The records have been updated accordingly.", " The matter may be treated as concluded.", " This disposes of the reference in full."],
};

const AREAS = ["Canal Colony", "Old Market", "Lake View Block", "Mill Road", "Temple Street", "School Lane", "Hill Block", "Garden Layout", "Riverside", "Weavers Colony", "Potters Street", "New Bus Stand", "Water Tank Road", "Clock Tower", "Mango Grove"];
const STATIONS = ["Riverside", "Hill Junction", "Mill Road", "Canal Halt", "Lake View", "Old Market", "Eastgate", "Westgate"];
const STREET_DEPTS = ["WAT", "ROA", "ELE"];
export interface Slots { place: string; unit: string; days: string }
export const slotsFor = (rng: Rng, dept: string): Slots => ({
  place: dept === "RAI" ? `${rng.pick(STATIONS)} station` : STREET_DEPTS.includes(dept) && rng.chance(0.7) ? `Lane ${rng.int(2, 19)}, ${rng.pick(AREAS)}` : rng.pick(AREAS),
  unit: String(rng.int(1200, 9800)),
  days: String(rng.int(4, 24)),
});
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayText = (at: number): string => { const d = new Date(at); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const fill = (text: string, s: Slots, date = "", time = ""): string =>
  text.replaceAll("{place}", s.place).replaceAll("{unit}", s.unit).replaceAll("{days}", s.days).replaceAll("{date}", date).replaceAll("{time}", time);

export interface ClosingText { quality: Quality; remark: string; evidenceType: string; evidenceNote: string | null }

/** `date` and `time` say when the work was done according to the remark. */
export function closingText(rng: Rng, quality: Quality, split: Split, scenario: Scenario, slots: Slots, workAt: number, variant = rng.int(0, 1)): ClosingText {
  const date = dayText(workAt);
  const minutes = String(rng.int(0, 11) * 5).padStart(2, "0");
  const [day, evening] = [rng.int(9, 17), rng.int(19, 21)];
  const full = (c: Scenario["terse"]): ClosingText => {
    // A lamp is tested after dark, and a night check does not happen at two in the afternoon.
    const hour = /night|evening|sunset|dusk|dark|lamp|light|glow/i.test(`${c.remark} ${c.evidence_note ?? ""}`) ? evening : day;
    const time = `${String(hour).padStart(2, "0")}:${minutes}`;
    return { quality, remark: fill(c.remark, slots, date, time), evidenceType: c.evidence_type, evidenceNote: c.evidence_note ? fill(c.evidence_note, slots, date, time) : null };
  };
  const plain = (remark: string): ClosingText => full({ remark, evidence_type: "none", evidence_note: null });
  switch (quality) {
    case "GENUINE_SPECIFIC": return full(scenario.genuine[variant]!);
    case "TERSE_GENUINE": return full(scenario.terse);
    case "BOILERPLATE": return plain(rng.pick(boilerplatePool(split)));
    case "FLUENT_GENERIC": {
      const c = plain(rng.pick(fluentPool(split)) + rng.pick(FLUENT_TAILS[split]));
      return rng.chance(0.25) ? { ...c, evidenceType: "document_ref", evidenceNote: "As per office file" } : c;
    }
    case "NO_EVIDENCE": return plain(scenario.no_evidence);
    case "WRONG_ISSUE": return plain(scenario.wrong_issue);
    case "REFERRED_AWAY": return plain(scenario.referred_away);
    case "CITIZEN_BLAMED": return plain(scenario.citizen_blamed);
    case "CONTRADICTS": return plain(scenario.contradicts);
    case "AMBIGUOUS": return plain(scenario.ambiguous);
  }
}
