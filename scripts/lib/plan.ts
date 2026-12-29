/** Decides everything about the 1,500 synthetic cases except what depends on the auditor's answer.
 *  The mix, the department personalities and the planted manipulation are design choices, listed in
 *  data/synth/README.md. */
import { HOUR, DAY, MINUTE } from "../../src/lib/clock";
import { CITIZENS, DEPARTMENTS, officersOf, type Person, SLA_HOURS, ZONES, citizen } from "./reference";
import { Rng } from "./rng";
import { closingText, type ClosingText, fill, generic, isFake, QUALITIES, type Quality, type Scenario, scenarioOf, scenarioPool, type Slots, slotsFor, type Split } from "./texts";

export const TOTAL = 1500;
export const REFERENCE_AT = Date.parse("2026-12-29T12:00:00Z");
const DAYS = 90;

/** docs/SYNTH.md E3, per 1,500 cases. */
export const MIX: Record<Quality, number> = {
  GENUINE_SPECIFIC: 600, TERSE_GENUINE: 120, BOILERPLATE: 150, FLUENT_GENERIC: 150, NO_EVIDENCE: 90,
  WRONG_ISSUE: 75, REFERRED_AWAY: 90, CITIZEN_BLAMED: 75, CONTRADICTS: 45, AMBIGUOUS: 105,
};

interface Personality { note: string; speed: number; spread: number; silent: number | null; override: number; laterFake: number; pull: Partial<Record<Quality, number>> }
const middle = (note: string, more: Partial<Personality> = {}): Personality => ({ note, speed: 0.55, spread: 0.55, silent: null, override: 0.2, laterFake: 0.12, pull: {}, ...more });
export const PERSONALITIES: Record<string, Personality> = {
  PEN: middle("closes with empty phrases and overrides the auditor, so many citizens reject", { override: 0.72, laterFake: 0.6, pull: { GENUINE_SPECIFIC: 0.12, TERSE_GENUINE: 0.1, BOILERPLATE: 5, FLUENT_GENERIC: 4, CITIZEN_BLAMED: 1.5 } }),
  POS: middle("strong: specific remarks, on time, confirmed by citizens", { speed: 0.34, spread: 0.4, laterFake: 0, pull: { GENUINE_SPECIFIC: 3, TERSE_GENUINE: 2, BOILERPLATE: 0.05, FLUENT_GENERIC: 0.05, NO_EVIDENCE: 0.2, WRONG_ISSUE: 0.2, REFERRED_AWAY: 0.2, CITIZEN_BLAMED: 0.1, CONTRADICTS: 0.2 } }),
  BAN: middle("closes fast, then citizens hear nothing more and do not answer", { speed: 0.2, spread: 0.4, silent: 0.78 }),
  ELE: middle("chronically slow: most cases pass the time limit", { speed: 1.2, spread: 0.45 }),
  WAT: middle("ordinary, noisy middle"),
  ROA: middle("ordinary, noisy middle; the department used in the demo"),
  HEA: middle("ordinary, noisy middle"),
  RAI: middle("ordinary, but officer OFF-041 overrides the auditor very often"),
};
export const SLOW_ZONE = "Zone E";
const SLOW_ZONE_FACTOR = 1.9;
const OVERRIDER = "OFF-041";
const BURST_CLOSER = "OFF-009";

export type Decision = "confirm" | "reject" | "silent";
export interface Closing extends ClosingText { resolved: boolean; decision: Decision; respondMs: number; reasonCode: string; comment: string | null }
export interface Cycle { factor: number; first: Closing; retry: Closing; onReturn: "resubmit" | "override"; returnMs: number; officer: Person; reassignMs: number; delegate: boolean }
export type ManipulationKind = "DUPLICATE_FLOOD" | "BURST_REJECTION" | "SELF_CONFIRM" | "TEMPLATE_TEXT";
export interface Plan {
  n: number; split: Split; quality: Quality; dept: string; category: string; scenario: Scenario; slots: Slots; zone: string; priority: keyof typeof SLA_HOURS; citizen: Person;
  title: string; description: string; filedAt: number; assignMs: number; selfAssigned: boolean; officer: Person;
  handoff: { share: number; to: Person; reason: string } | null;
  pause: { share: number; ms: number; question: string; answer: string } | null;
  cycles: Cycle[];
  manipulation: ManipulationKind | null;
  /** Edge cases: the case is still open in this cycle, with exactly this share of its time used. */
  edge: { cycle: number; share: number; label: string } | null;
  closeAt: number | null; respondAt: number | null; sameDevice: boolean;
}

const HANDOFF_REASONS = ["This area belongs to another officer", "Needs the maintenance crew list, which this officer holds", "On leave from tomorrow, passing the open cases on", "The earlier visit was done by this officer", "Workload shared on the supervisor's advice"];
const QUESTIONS = ["Please confirm the exact spot and a good time for a visit.", "Please share the receipt or file number you were given.", "Is the problem there all day or only at certain hours?"];
const ANSWERS = ["It is the second one from the corner. Evenings are fine.", "The number on my slip is the same as in the complaint.", "It is there all day, but worse in the evening."];
const COMMENTS: Record<string, string[]> = {
  NOT_FIXED: ["Nothing has changed since I complained.", "It worked for one day and then stopped again."],
  WRONG_ISSUE: ["They describe some other work, not my problem.", "This is not what I complained about."],
  PARTIAL: ["Only half of the work was done.", "One part is done, the rest is the same."],
  NO_CONTACT: ["Nobody came and nobody called me.", "I was at home the whole week. No visit."],
};
const REASON_FOR: Partial<Record<Quality, string>> = { WRONG_ISSUE: "WRONG_ISSUE", CITIZEN_BLAMED: "NO_CONTACT", AMBIGUOUS: "PARTIAL" };
const SECOND_VISIT = ["Second visit. ", "Rework done. ", "After the reopening: "];

/** Simulated citizens (E3.4). People do sometimes confirm things that are not fixed. */
function respond(rng: Rng, text: ClosingText, personality: Personality): Closing {
  const fake = isFake(text.quality);
  const resolved = rng.chance(fake === null ? 0.5 : fake ? 0.1 : 0.9);
  const silence = personality.silent ?? (resolved ? 0.18 : 0.35);
  const answered = 1 - silence;
  const confirmShare = resolved ? 0.8 / 0.82 : 0.1 / 0.65;
  const decision = rng.weighted<Decision>([["confirm", answered * confirmShare], ["reject", answered * (1 - confirmShare)], ["silent", silence]]);
  const reasonCode = REASON_FOR[text.quality] ?? rng.weighted([["NOT_FIXED", 6], ["PARTIAL", 2], ["NO_CONTACT", 2]] as const);
  return { ...text, resolved, decision, respondMs: Math.min(6.8 * DAY, rng.logNormal(20, 0.9) * HOUR), reasonCode, comment: rng.chance(0.6) ? rng.pick(COMMENTS[reasonCode]!) : null };
}

/** Gives every department about the same number of cases while the global mix stays exact. */
function assignMix(): { dept: string; quality: Quality }[] {
  const rng = new Rng("mix");
  const room = new Map(DEPARTMENTS.map((d, i) => [d.code, Math.floor(TOTAL / DEPARTMENTS.length) + (i < TOTAL % DEPARTMENTS.length ? 1 : 0)]));
  const rows: { dept: string; quality: Quality }[] = [];
  for (const quality of [...QUALITIES].sort((a, b) => MIX[a] - MIX[b])) {
    for (let i = 0; i < MIX[quality]; i++) {
      const dept = rng.weighted(DEPARTMENTS.map((d) => [d.code, (room.get(d.code) ?? 0) * (PERSONALITIES[d.code]!.pull[quality] ?? 1)] as const).filter(([, w]) => w > 0));
      room.set(dept, room.get(dept)! - 1);
      rows.push({ dept, quality });
    }
  }
  return rng.shuffle(rows);
}

/** Test cases: 300, spread evenly over department and closure quality (largest remainder). */
function chooseTest(rows: { dept: string; quality: Quality; reserved: boolean }[]): Set<number> {
  const rng = new Rng("split");
  const groups = Map.groupBy(rows.map((r, i) => ({ ...r, i })), (r) => `${r.dept}:${r.quality}`);
  const wanted = [...groups.values()].map((all) => { const free = rng.shuffle(all.filter((r) => !r.reserved)); return { free, exact: Math.min(free.length, all.length * 0.2) }; });
  const take = wanted.map((g) => Math.floor(g.exact));
  const order = wanted.map((g, i) => ({ i, rest: g.exact - Math.floor(g.exact) })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (let left = 300 - take.reduce((s, n) => s + n, 0), k = 0; left > 0; k = (k + 1) % order.length) {
    const i = order[k]!.i;
    if (take[i]! < wanted[i]!.free.length) { take[i]!++; left--; }
  }
  return new Set(wanted.flatMap((g, i) => g.free.slice(0, take[i]).map((r) => r.i)));
}

interface Special { kind: ManipulationKind | "DECOY" | "EDGE" | "BURST_CLOSING"; index: number; group?: string }

export function buildPlans(): Plan[] {
  const rows = assignMix();
  const special = new Map<number, Special>();
  const reserve = (count: number, make: (i: number) => Special, fits: (r: { dept: string; quality: Quality }) => boolean) => {
    let found = 0;
    for (let i = 0; i < rows.length && found < count; i++) if (!special.has(i) && fits(rows[i]!)) special.set(i, make(found++));
    if (found < count) throw new Error(`only ${found} of ${count} rows fit`);
  };
  // Exactly 99.9%, 100%, 150% and 200% of the time limit, in six situations.
  const SITUATIONS = [["plain", 0], ["paused", 0], ["handed over", 0], ["reopened once", 1], ["reopened twice", 2], ["reopened and paused", 1]] as const;
  const SHARES = [0.999, 1, 1.5, 2];
  const edges = SITUATIONS.flatMap(([label, cycle]) => SHARES.map((share) => ({ label: `${label}, ${share * 100}%`, cycle, share })));
  const isDept = (...codes: string[]) => (r: { dept: string }) => codes.includes(r.dept);
  reserve(edges.length, (index) => ({ kind: "EDGE", index }), (r) => isDept("WAT", "HEA", "RAI", "ELE")(r) && r.quality === "GENUINE_SPECIFIC");
  reserve(10, (index) => ({ kind: "DUPLICATE_FLOOD", index, group: "Flood One" }), isDept("WAT"));
  reserve(10, (index) => ({ kind: "DUPLICATE_FLOOD", index, group: "Flood Two" }), isDept("ELE"));
  reserve(8, (index) => ({ kind: "BURST_REJECTION", index, group: "Burst One" }), (r) => isDept("HEA", "RAI", "WAT")(r) && r.quality === "GENUINE_SPECIFIC");
  reserve(3, (index) => ({ kind: "SELF_CONFIRM", index, group: `Self Confirm ${["One", "Two", "Three"][index]}` }), (r) => isDept("BAN", "HEA", "RAI")(r) && r.quality === "GENUINE_SPECIFIC");
  reserve(30, (index) => ({ kind: "TEMPLATE_TEXT", index, group: `Template ${(index % 12) + 1}` }), isDept("BAN"));
  reserve(3, (index) => ({ kind: "DECOY", index, group: "Decoy Three Complaints" }), isDept("WAT", "ROA", "HEA"));
  reserve(11, (index) => ({ kind: "BURST_CLOSING", index }), (r) => r.dept === "PEN" && r.quality === "BOILERPLATE");
  const test = chooseTest(rows.map((r, i) => ({ ...r, reserved: special.has(i) })));

  const plans = rows.map((r, i) => buildPlan(i, r.dept, r.quality, test.has(i) ? "test" : "dev", special.get(i), edges));
  return plans;
}

function buildPlan(i: number, dept: string, quality: Quality, split: Split, special: Special | undefined, edges: { label: string; cycle: number; share: number }[]): Plan {
  const rng = new Rng(`case:${i}`);
  const p = PERSONALITIES[dept]!;
  const grouped = special?.kind === "DUPLICATE_FLOOD" || special?.kind === "TEMPLATE_TEXT";
  // Members of one planted group share their text, zone and rough filing time.
  const shared = grouped ? new Rng(`group:${special.kind}:${special.kind === "TEMPLATE_TEXT" ? "all" : special.group}`) : rng;
  const categories = DEPARTMENTS.find((d) => d.code === dept)!.categories;
  const category = shared.pick(categories);
  const scenario = scenarioOf(dept, category, shared.pick(scenarioPool(split)));
  const slots = slotsFor(shared, dept);
  const zone = shared.pick(ZONES);
  const priority = shared.weighted([["urgent", 20], ["normal", 55], ["low", 25]] as const);
  let filedAt = REFERENCE_AT - rng.between(0.2, DAYS) * DAY;
  if (grouped) filedAt = REFERENCE_AT - shared.between(25, 40) * DAY + (special.kind === "DUPLICATE_FLOOD" ? special.index * 31 * MINUTE : rng.between(0, 6) * DAY);
  // Planted cases have fixed times. They are set before the texts, because remarks mention dates.
  let closeAt: number | null = null;
  let respondAt: number | null = null;
  if (special?.kind === "DECOY") filedAt = REFERENCE_AT - 33 * DAY + special.index * 4 * HOUR;
  if (special?.kind === "SELF_CONFIRM") filedAt = REFERENCE_AT - (15 + special.index * 6) * DAY;
  if (special?.kind === "BURST_REJECTION") {
    respondAt = REFERENCE_AT - 12 * DAY + special.index * 3 * MINUTE;
    closeAt = respondAt - rng.between(1, 3) * DAY;
    filedAt = closeAt - rng.between(1, 5) * DAY;
  }
  if (special?.kind === "BURST_CLOSING") {
    closeAt = REFERENCE_AT - 2 * DAY + special.index * 48_000;
    filedAt = closeAt - rng.between(1.5, 6) * DAY;
  }
  if (special?.kind === "EDGE") {
    const e = edges[special.index]!; // play() moves this to the exact millisecond
    filedAt = REFERENCE_AT - SLA_HOURS[priority] * HOUR * (e.cycle === 0 ? e.share : 0.5 + 0.35 * (e.cycle - 1) + e.share / 2);
  }

  filedAt = Math.round(filedAt / 1000) * 1000;
  if (closeAt !== null) closeAt = Math.round(closeAt);

  const officers = officersOf(dept);
  const byName = (pseudonym: string) => officers.find((o) => o.pseudonym === pseudonym);
  let officer = rng.pick(officers);
  if (dept === "RAI" && isFake(quality) && rng.chance(0.45)) officer = byName(OVERRIDER) ?? officer;
  if (special?.kind === "BURST_CLOSING") officer = byName(BURST_CLOSER)!;
  const others = (used: Person[]) => rng.pick(officers.filter((o) => !used.includes(o)));
  const speed = p.speed * (zone === SLOW_ZONE ? SLOW_ZONE_FACTOR : 1);
  const overrideShare = officer.pseudonym === OVERRIDER ? 0.95 : p.override;

  const used = [officer];
  const cycles = Array.from({ length: 4 }, (_, c): Cycle => {
    const q: Quality = c === 0 ? quality : rng.chance(p.laterFake) ? rng.pick(["BOILERPLATE", "FLUENT_GENERIC", "NO_EVIDENCE"] as const) : "GENUINE_SPECIFIC";
    const variant = rng.int(0, 1);
    const early = isFake(q) ? 0.65 : 1; // unsupported closures come sooner
    const factor = Math.min(2.5, Math.max(0.1, rng.logNormal(speed * early, p.spread)));
    const workAt = c === 0 && closeAt !== null ? closeAt - 3 * HOUR : filedAt + factor * SLA_HOURS[priority] * HOUR * (c === 0 ? 0.9 : 1.6);
    const again = (t: ClosingText): ClosingText => (c > 0 && !isFake(t.quality) ? { ...t, remark: rng.pick(SECOND_VISIT) + t.remark } : t);
    const holder = c === 0 ? officer : others(used);
    if (c > 0) used.push(holder);
    return {
      factor, officer: holder, onReturn: rng.chance(overrideShare) ? "override" : "resubmit",
      first: respond(rng, again(closingText(rng, q, split, scenario, slots, workAt, variant)), p),
      retry: respond(rng, again(closingText(rng, "GENUINE_SPECIFIC", split, scenario, slots, workAt + 20 * HOUR, 1 - variant)), p),
      returnMs: rng.between(2, 20) * HOUR, reassignMs: rng.between(0.5, 6) * HOUR, delegate: rng.chance(0.7),
    };
  });

  const plan: Plan = {
    n: i, split, quality, dept, category, scenario, slots, zone, priority, title: scenario.title, description: fill(scenario.description, slots),
    citizen: special?.group ? citizen(special.group) : CITIZENS[rng.int(0, 89)]!,
    filedAt, assignMs: Math.min(rng.between(0.5, 16) * HOUR, 0.08 * SLA_HOURS[priority] * HOUR), selfAssigned: rng.chance(0.65), officer,
    handoff: rng.chance(0.1) ? { share: rng.between(0.2, 0.7), to: others(used), reason: rng.pick(HANDOFF_REASONS) } : null,
    pause: rng.chance(0.06) ? { share: rng.between(0.1, 0.8), ms: rng.between(6, 60) * HOUR, question: rng.pick(QUESTIONS), answer: rng.pick(ANSWERS) } : null,
    cycles, manipulation: null, edge: null, closeAt, respondAt, sameDevice: false,
  };
  if (plan.handoff) used.push(plan.handoff.to);
  if (special) applySpecial(plan, special, edges);
  return plan;
}

function applySpecial(plan: Plan, special: Special, edges: { label: string; cycle: number; share: number }[]): void {
  const first = plan.cycles[0]!;
  const quick = () => { plan.pause = null; plan.handoff = null; first.onReturn = "override"; first.returnMs = 20 * MINUTE; };
  if (special.kind in { DUPLICATE_FLOOD: 1, TEMPLATE_TEXT: 1, BURST_REJECTION: 1, SELF_CONFIRM: 1 }) plan.manipulation = special.kind as ManipulationKind;
  switch (special.kind) {
    case "EDGE": {
      const e = edges[special.index]!;
      plan.edge = e;
      plan.pause = e.label.includes("paused") ? { share: 0.4, ms: 17 * HOUR, question: QUESTIONS[0]!, answer: ANSWERS[0]! } : null;
      plan.handoff = e.label.includes("handed") ? { share: 0.5, to: officersOf(plan.dept).find((o) => o !== plan.officer)!, reason: HANDOFF_REASONS[0]! } : null;
      for (const c of plan.cycles.slice(0, e.cycle)) {
        c.factor = Math.min(c.factor, 0.6);
        c.onReturn = "override"; c.returnMs = HOUR;
        for (const text of [c.first, c.retry]) Object.assign(text, { decision: "reject", respondMs: 9 * HOUR, reasonCode: "NOT_FIXED" });
      }
      break;
    }
    case "DUPLICATE_FLOOD":
      plan.description += ` This is my message number ${special.index + 1}.`;
      break;
    case "TEMPLATE_TEXT":
      plan.description += ` Form ${100 + special.index}.`;
      break;
    case "BURST_REJECTION": {
      quick();
      for (const text of [first.first, first.retry]) Object.assign(text, { decision: "reject", reasonCode: "NOT_FIXED", comment: null });
      break;
    }
    case "SELF_CONFIRM":
      quick();
      plan.sameDevice = true;
      for (const text of [first.first, first.retry]) Object.assign(text, { decision: "confirm", respondMs: (70 + special.index * 25) * 1000 });
      break;
    case "BURST_CLOSING":
      plan.pause = null; plan.handoff = null;
      first.first.remark = generic.boilerplate[0]!;
      break;
    case "DECOY": break;
  }
}
