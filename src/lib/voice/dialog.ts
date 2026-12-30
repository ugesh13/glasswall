import { type AreaMatch, type Ward, wardLabel } from "../directory/wards";
import {
  bestOf, CATEGORY_WORDS, caseNumberOf, codeOf, DEPARTMENT_WORDS, type Lang, PART, type Part, PURPOSE, saysUnknown, scrubSpoken,
  tidy, type Verdict, verdictOf, wantsRepeat, wantsStop, yesNo,
} from "./hear";
import { CODE, type Line, spellOut, TEXTS } from "./say";

/** The helpline as a fixed list of steps. A model may only read an answer into fields. It cannot choose a step,
 *  a sentence or an action, so nothing a caller says to it can file, change or close a case. */
export type Step =
  | "consent" | "purpose" | "what" | "where" | "when" | "department" | "category" | "urgency" | "read_back" | "change" | "same_problem"
  | "reference" | "code" | "info" | "verdict" | "verdict_check" | "end";
export type EndStatus = "filed" | "joined" | "answered" | "refused" | "ended" | "web_form";

export interface Fields {
  description?: string; english?: string; category?: string; dept?: string;
  /** Null: we asked, and the ward stays unknown. */
  wardCode?: string | null; place?: string; since?: string; urgent?: boolean;
  /** The similar case that was found, and whether it is the caller's own. */
  twin?: { ref: string; own: boolean }; number?: string; verdict?: Verdict; caseId?: string;
}
export interface State {
  step: Step; tries: number; fields: Fields; ask: Line[]; status: "open" | EndStatus;
  /** The wards to choose from while the helpline asks which one is meant. */
  near?: string[];
}
export interface Turn { state: State; say: Line[]; act?: Act }

/** What the server may do for a caller. Only this file asks for it, and only at the marked places. */
export type Act = { do: "file"; anyway: boolean } | { do: "join" } | { do: "open"; number: string; code: string } | { do: "verify"; verdict: Verdict } | { do: "info"; text: string };
export type ActResult =
  | { is: "filed"; ref: string; office: { name: string; phone: string | null; helpline: { name: string; phone: string } | null } }
  | { is: "twin"; ref: string; own: boolean } | { is: "joined"; ref: string; people: number }
  | { is: "no_match" } | { is: "claim"; caseId: string; remark: string } | { is: "question"; caseId: string; question: string }
  | { is: "working" } | { is: "proven_before" } | { is: "too_late" }
  | { is: "proven" } | { is: "reopened"; level: string } | { is: "info_given" } | { is: "limit" } | { is: "failed" };

export interface Category { name: string; dept: string }
/** What a model read out of one answer. Every value is checked again before it is used. */
export interface Reading { category: string | null; place: string | null; since: string | null; english: string | null }
export interface Ears {
  lang: Lang; wards: readonly Ward[]; categories: readonly Category[];
  read(text: string): Promise<Reading | null>;
  area(text: string): Promise<AreaMatch>;
}

const MAX_TRIES = 2;
/** The helpline says "Since:" itself. */
const timeOf = (text: string): string => scrubSpoken(text).replace(/^(?:since|for)\s+(?=\S)/i, "").replace(/[.]$/, "").slice(0, 80);
const end = (state: State, status: EndStatus, say: Line[]): Turn => ({ state: { ...state, step: "end", tries: 0, ask: [], status }, say });
const line = (text: string, speak?: string): Line => (speak === undefined ? { text } : { text, speak });
/** Written as one line, spoken with every sign on its own. */
const withRef = (make: (ref: string) => string, ref: string): Line => line(make(ref), make(spellOut(ref)));

export const START: State = { step: "consent", tries: 0, fields: {}, ask: [], status: "open" };
export function greet(lang: Lang): Turn {
  const t = TEXTS[lang];
  const ask = [line(t.consent)];
  return { state: { ...START, ask }, say: [line(t.welcome), line(t.privacy), ...ask] };
}

/** The short answers a person can press instead of speaking. */
export function choicesFor(state: State, lang: Lang, ears: { categories: readonly Category[] }): { label: string; text: string }[] {
  const t = TEXTS[lang];
  const same = (...labels: string[]) => labels.map((label) => ({ label, text: label }));
  switch (state.step) {
    case "consent": case "urgency": case "read_back": case "same_problem": case "verdict_check": return same(t.yes, t.no);
    case "verdict": return same(t.yes, t.no, t.partly);
    case "purpose": return same(t.pickReport, t.pickAnswer);
    case "change": return same(t.pickWhat, t.pickWhere, t.pickWhen, t.pickUrgency);
    case "where": return same(...(state.near ?? []), t.unknown);
    case "when": return same(t.unknown);
    case "category": return same(...ears.categories.filter((c) => c.dept === state.fields.dept).map((c) => c.name));
    default: return [];
  }
}

/** The next open question, always in the same order. When nothing is open, everything is read back. */
function next(state: State, ears: Ears, before: Line[] = []): Turn {
  const t = TEXTS[ears.lang], f = state.fields;
  const go = (step: Step, ...ask: Line[]): Turn => ({ state: { ...state, step, tries: 0, ask, near: [] }, say: [...before, ...ask] });
  if (f.description === undefined) return go("what", line(t.what));
  if (f.place === undefined) return go("where", line(t.where));
  if (f.since === undefined) return go("when", line(t.when));
  if (f.category === undefined) return f.dept === undefined ? go("department", line(t.department)) : go("category", line(t.category(ears.categories.filter((c) => c.dept === f.dept).map((c) => c.name).join(", "))));
  if (f.urgent === undefined) return go("urgency", line(t.urgency));
  const ward = ears.wards.find((w) => w.code === f.wardCode);
  return go("read_back", line(t.check), line(t.problem(f.category)), line(t.place(ward ? wardLabel(ward) : f.place)), line(t.since(f.since)), line(f.urgent ? t.urgent : t.notUrgent), line(t.words(f.description.slice(0, 240))), line(t.right));
}

/** Asks the same question once more, and gives up politely after the second time. */
function again(state: State, sorry: string, giveUp: () => Turn): Turn {
  if (state.tries + 1 >= MAX_TRIES) return giveUp();
  return { state: { ...state, tries: state.tries + 1 }, say: [line(sorry), ...state.ask.slice(-1)] };
}

/** One thing the caller said. Works out the next step, and the one action the server may take, if any. */
export async function hear(state: State, heard: string, ears: Ears): Promise<Turn> {
  const t = TEXTS[ears.lang];
  const text = tidy(heard).slice(0, 600);
  const f = state.fields;
  const put = (patch: Partial<Fields>): State => ({ ...state, fields: { ...f, ...patch } });
  const webForm = () => end(state, "web_form", [line(t.webForm), line(t.bye)]);
  const nothing = () => end(state, "ended", [line(t.nothing)]);

  if (state.step === "end") return { state, say: [] };
  if (state.step !== "info" && wantsStop(text)) return state.step === "consent" ? end(state, "refused", [line(t.refused)]) : nothing();
  if (wantsRepeat(text)) return { state, say: state.ask };

  switch (state.step) {
    case "consent": {
      const yes = yesNo(text);
      const refuse = () => end(state, "refused", [line(t.refused)]);
      if (yes === null) return again(state, t.yesNo, refuse);
      const ask = [line(t.purpose)];
      return yes ? { state: { ...state, step: "purpose", tries: 0, ask }, say: ask } : refuse();
    }
    case "purpose": {
      const purpose = text === t.pickReport ? "report" : text === t.pickAnswer ? "answer" : bestOf(text, PURPOSE);
      if (purpose === "answer") return askReference(state, ears.lang);
      if (purpose === "report") return next(state, ears);
      // Many people say at once what is wrong.
      if (bestOf(text, CATEGORY_WORDS)) return describe(state, text, ears);
      return again(state, t.notClear, webForm);
    }
    case "what":
      return text.length < 10 ? again(state, t.more, webForm) : describe(state, text, ears);
    case "where": {
      if (saysUnknown(text) || text === t.unknown) return next(put({ wardCode: null, place: text }), ears);
      if (text.length < 2) return again(state, t.notClear, () => next(put({ wardCode: null, place: t.unknown }), ears));
      return locate(state, text, ears.lang === "hi" ? ((await ears.read(text))?.place ?? text) : text, ears);
    }
    case "when":
      return text.length < 2 ? again(state, t.notClear, webForm) : next(put({ since: timeOf(text) }), ears);
    case "department": {
      const category = categoryIn(text, ears);
      const dept = category?.dept ?? bestOf(text, DEPARTMENT_WORDS) ?? undefined;
      if (!dept || !ears.categories.some((c) => c.dept === dept)) return again(state, t.notClear, webForm);
      return next(put({ dept, ...(category && { category: category.name }) }), ears);
    }
    case "category": {
      const own = ears.categories.filter((c) => c.dept === f.dept);
      const exact = own.find((c) => c.name.toLowerCase() === text.toLowerCase().replace(/[.!]$/, ""));
      const found = exact ?? categoryIn(text, { ...ears, categories: own }) ?? own.find((c) => c.name === bestOf(text, Object.fromEntries(own.map((o) => [o.name, o.name.toLowerCase().split(" ")]))));
      return found ? next(put({ category: found.name }), ears) : again(state, t.notClear, webForm);
    }
    case "urgency": {
      const yes = yesNo(text);
      return yes === null ? again(state, t.yesNo, () => next(put({ urgent: false }), ears)) : next(put({ urgent: yes }), ears);
    }
    case "read_back": {
      const yes = yesNo(text);
      if (yes === null) return again(state, t.yesNo, webForm);
      if (yes) return { state: { ...state, tries: 0 }, say: [], act: { do: "file", anyway: false } };
      const ask = [line(t.change)];
      return { state: { ...state, step: "change", tries: 0, ask }, say: ask };
    }
    case "change": {
      const picks: Record<string, Part> = { [t.pickWhat]: "what", [t.pickWhere]: "where", [t.pickWhen]: "when", [t.pickUrgency]: "urgency" };
      const part = picks[text] ?? bestOf(text, PART);
      if (!part) return again(state, t.notClear, webForm);
      const { description, english, category, dept, wardCode, place, since, urgent } = f;
      const kept: Fields = {
        ...(part !== "what" && { ...(description !== undefined && { description }), ...(english !== undefined && { english }), ...(category !== undefined && { category }), ...(dept !== undefined && { dept }) }),
        ...(part !== "where" && { ...(wardCode !== undefined && { wardCode }), ...(place !== undefined && { place }) }),
        ...(part !== "when" && since !== undefined && { since }), ...(part !== "urgency" && urgent !== undefined && { urgent }),
      };
      return next({ ...state, fields: kept }, ears);
    }
    case "same_problem": {
      const yes = yesNo(text);
      // A wrong "yes" would swallow a complaint, a wrong "no" only makes a second one.
      if (yes === null) return again(state, t.yesNo, () => ({ state, say: [], act: { do: "file", anyway: true } }));
      if (!yes) return { state: { ...state, tries: 0 }, say: [], act: { do: "file", anyway: true } };
      return f.twin?.own ? end(state, "ended", [withRef(t.sameDone, f.twin.ref), line(t.bye)]) : { state: { ...state, tries: 0 }, say: [], act: { do: "join" } };
    }
    case "reference": {
      const number = caseNumberOf(text);
      if (!number) return again(state, t.notClear, nothing);
      const ask = [line(t.secret)];
      return { state: { ...put({ number }), step: "code", ask }, say: ask };
    }
    case "code": {
      const code = codeOf(text);
      if (!code || !f.number) return again(state, t.notClear, nothing);
      return { state, say: [], act: { do: "open", number: f.number, code } };
    }
    case "info":
      return text.length < 2 ? again(state, t.more, nothing) : { state, say: [], act: { do: "info", text: scrubSpoken(text) } };
    case "verdict": {
      const picks: Record<string, Verdict> = { [t.yes]: "yes", [t.no]: "no", [t.partly]: "partly" };
      const verdict = picks[text] ?? verdictOf(text);
      if (!verdict) return again(state, t.notClear, nothing);
      const ask = [line({ yes: t.sureYes, no: t.sureNo, partly: t.surePartly }[verdict])];
      return { state: { ...put({ verdict }), step: "verdict_check", tries: 0, ask }, say: ask };
    }
    case "verdict_check": {
      const yes = yesNo(text);
      if (yes === null) return again(state, t.yesNo, nothing);
      if (yes && f.verdict) return { state, say: [], act: { do: "verify", verdict: f.verdict } };
      const ask = [line(t.fixed)];
      return { state: { ...state, step: "verdict", tries: 0, ask }, say: ask };
    }
  }
}

function askReference(state: State, lang: Lang, before: Line[] = [], tries = 0): Turn {
  const ask = [line(TEXTS[lang].reference)];
  return { state: { ...state, step: "reference", tries, ask }, say: [...before, ...ask] };
}

const categoryIn = (text: string, ears: Pick<Ears, "categories">): Category | undefined => { const name = bestOf(text, CATEGORY_WORDS); return ears.categories.find((c) => c.name === name); };

/** In English a place or a time counts only if the caller really said it. The model may shorten, not invent. */
const said = (text: string, part: string | null, lang: Lang): string | null => (part && (lang !== "en" || tidy(text).toLowerCase().includes(tidy(part).toLowerCase())) ? tidy(part) : null);

async function describe(state: State, text: string, ears: Ears): Promise<Turn> {
  const reading = await ears.read(text);
  const category = ears.categories.find((c) => c.name === reading?.category) ?? categoryIn(text, ears);
  const since = said(text, reading?.since ?? null, ears.lang), place = said(text, reading?.place ?? null, ears.lang);
  const filled: State = { ...state, fields: {
    ...state.fields, description: scrubSpoken(text), ...(ears.lang === "hi" && reading?.english && { english: scrubSpoken(reading.english).slice(0, 600) }),
    ...(category && { category: category.name, dept: category.dept }), ...(since && state.fields.since === undefined && { since: timeOf(since) }),
  } };
  if (place && state.fields.place === undefined) {
    const area = await ears.area(place);
    if (area.kind === "one") return next({ ...filled, fields: { ...filled.fields, wardCode: area.ward.code, place: scrubSpoken(place).slice(0, 120) } }, ears);
    if (area.kind === "several" && area.wards.length <= MAX_NEAR) return whichWard(filled, area.wards, 0, ears.lang);
  }
  return next(filled, ears);
}

/** "Koramangala" is an area with two wards. */
const MAX_NEAR = 5;
function whichWard(state: State, wards: readonly Ward[], tries: number, lang: Lang): Turn {
  const near = wards.slice(0, MAX_NEAR).map(wardLabel), ask = [line(TEXTS[lang].which(near.join(", ")))];
  return { state: { ...state, step: "where", tries, ask, near }, say: ask };
}

async function locate(state: State, text: string, place: string, ears: Ears): Promise<Turn> {
  const t = TEXTS[ears.lang];
  const area = await ears.area(place);
  const words = scrubSpoken(text).slice(0, 120);
  if (area.kind === "one") return next({ ...state, fields: { ...state.fields, wardCode: area.ward.code, place: words } }, ears);
  // After two tries the case goes on without a ward, and the caller gets the number of the city helpline.
  if (state.tries + 1 >= MAX_TRIES) return next({ ...state, fields: { ...state.fields, wardCode: null, place: words } }, ears);
  if (area.kind === "several") return whichWard(state, area.wards, state.tries + 1, ears.lang);
  const ask = [line(t.noArea)];
  return { state: { ...state, tries: state.tries + 1, ask, near: [] }, say: ask };
}

/** Turns the result of an action into words. No action can follow from here without the caller speaking again. */
export function after(state: State, result: ActResult, lang: Lang): Turn {
  const t = TEXTS[lang];
  const ended = (...say: Line[]) => end(state, "ended", [...say, line(t.bye)]);
  switch (result.is) {
    case "filed": {
      const o = result.office;
      return end(state, "filed", [
        withRef(t.filed, result.ref), line(t.code(CODE)), line(t.office(o.name)),
        ...(o.phone ? [line(t.phone(o.phone), t.phone(spellOut(o.phone)))] : o.helpline ? [line(t.helpline(o.helpline.name, o.helpline.phone), t.helpline(o.helpline.name, spellOut(o.helpline.phone)))] : []),
        line(t.later), line(t.bye),
      ]);
    }
    case "twin": {
      const ask = [withRef(result.own ? t.own : t.other, result.ref)];
      return { state: { ...state, step: "same_problem", tries: 0, ask, fields: { ...state.fields, twin: { ref: result.ref, own: result.own } } }, say: ask };
    }
    case "joined": return end(state, "joined", [line(t.joined(result.ref, String(result.people)), t.joined(spellOut(result.ref), String(result.people))), line(t.bye)]);
    // Never says which of the two was wrong.
    case "no_match": return state.tries + 1 > MAX_TRIES ? end(state, "ended", [line(t.nothing)]) : askReference(state, lang, [line(t.noMatch)], state.tries + 1);
    case "claim": {
      const ask = [line(t.claim(result.remark)), line(t.fixed)];
      return { state: { ...state, step: "verdict", tries: 0, ask, fields: { caseId: result.caseId } }, say: ask };
    }
    case "question": {
      const ask = [line(t.question(result.question)), line(t.answer)];
      return { state: { ...state, step: "info", tries: 0, ask, fields: { caseId: result.caseId } }, say: ask };
    }
    case "working": return ended(line(t.working));
    case "proven_before": return ended(line(t.provenBefore));
    case "too_late": return ended(line(t.tooLate));
    case "proven": return end(state, "answered", [line(t.proven), line(t.bye)]);
    case "reopened": return end(state, "answered", [line(t.reopened(result.level)), line(t.bye)]);
    case "info_given": return end(state, "answered", [line(t.answered), line(t.bye)]);
    case "limit": return end(state, "ended", [line(t.limit), line(t.bye)]);
    case "failed": return end(state, "web_form", [line(t.webForm), line(t.bye)]);
  }
}
