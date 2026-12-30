import { scrubPII } from "../scrub";

/** What a person said, turned into yes, no, digits or a choice by fixed rules. No model is involved here. */
export type Lang = "en" | "hi";

const DEVANAGARI_ZERO = 0x0966;
/** Same letters and same digits, however the browser wrote them down. */
export const tidy = (text: string): string =>
  text.normalize("NFC").replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - DEVANAGARI_ZERO)).replace(/\s+/g, " ").trim();

export const wordsOf = (text: string): string[] => tidy(text).toLowerCase().replace(/[’']/g, "").split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

const DIGIT: Readonly<Record<string, string>> = {
  zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
  shunya: "0", ek: "1", do: "2", teen: "3", char: "4", chaar: "4", paanch: "5", panch: "5", chhe: "6", chhah: "6", saat: "7", aath: "8", nau: "9",
  "शून्य": "0", "जीरो": "0", "ज़ीरो": "0", "एक": "1", "दो": "2", "तीन": "3", "चार": "4", "पांच": "5", "पाँच": "5", "छह": "6", "छः": "6", "छे": "6", "सात": "7", "आठ": "8", "नौ": "9",
};
const TIMES: Readonly<Record<string, number>> = { double: 2, triple: 3, "डबल": 2, "ट्रिपल": 3 };

/** "zero zero one double five 7" becomes "001557". */
export function digitsOf(text: string): string {
  let out = "", times = 1;
  for (const w of wordsOf(text)) {
    if (TIMES[w]) { times = TIMES[w]; continue; }
    const d = /^\d+$/.test(w) ? w : DIGIT[w];
    if (d) out += d.length === 1 ? d.repeat(times) : d;
    times = 1;
  }
  return out;
}

/** The number at the end of a reference: from "GW/2026/ROA/001507", "2026 001507", "1507" or single digits. */
export function caseNumberOf(text: string): string | null {
  const whole = /gw[\s/-]*20\d\d[\s/-]*[a-z]{3}[\s/-]*(\d{6})\b/i.exec(tidy(text))?.[1];
  if (whole) return whole;
  const all = digitsOf(text);
  const d = all.length > 6 ? all.replace(/^20\d\d/, "") : all;
  return d.length >= 1 && d.length <= 6 && Number(d) > 0 ? d.padStart(6, "0") : null;
}

export const codeOf = (text: string): string | null => { const d = digitsOf(text); return d.length === 6 ? d : null; };

const SPOKEN_DIGIT = `(?:${Object.keys(DIGIT).filter((w) => w !== "do" && w !== "char").join("|")}|double|triple)`;
const LONG_NUMBER = [/(?:\d[\s.,-]*){9,}\d/g, new RegExp(`(?<!\\p{L})(?:${SPOKEN_DIGIT}[\\s,-]+){6,}${SPOKEN_DIGIT}(?!\\p{L})`, "giu")];
/** Speech writes a phone number in more ways than typing does, digit by digit or as words. */
export const scrubSpoken = (text: string): string => LONG_NUMBER.reduce((t, r) => t.replace(r, "[number removed]"), scrubPII(tidy(text)));

const YES = new Set(["yes", "yeah", "yep", "yup", "sure", "ok", "okay", "agree", "agreed", "haan", "han", "haa", "हाँ", "हां", "हा", "सहमत"]);
/** Polite or vague words. They mean yes only when nothing in the sentence says no. */
const MAYBE_YES = new Set(["correct", "right", "ji", "जी", "sahi", "सही", "theek", "thik", "ठीक", "बिल्कुल"]);
const NO = new Set(["no", "nope", "not", "never", "dont", "isnt", "wasnt", "hasnt", "didnt", "cannot", "cant", "disagree", "wrong", "incorrect", "nahi", "nahin", "nai", "नहीं", "नही", "ना", "मत", "गलत", "ग़लत", "असहमत"]);

/** Null means unclear: both or neither. Then the caller is asked again, never understood as yes. */
export function yesNo(text: string): boolean | null {
  const said = wordsOf(text);
  const no = said.some((w) => NO.has(w)), yes = said.some((w) => YES.has(w));
  if (no && yes) return null;
  if (no) return false;
  return yes || said.some((w) => MAYBE_YES.has(w)) ? true : null;
}

const PARTLY = new Set(["partly", "partially", "partial", "half", "almost", "somewhat", "aadha", "adha", "thoda", "आधा", "अधूरा", "थोड़ा"].map((w) => w.normalize("NFC")));
const WHOLLY = new Set(["completely", "fully", "entirely", "पूरा", "पूरी"]);
const FIXED = new Set(["fixed", "repaired", "solved", "working", "works"]);
export type Verdict = "yes" | "no" | "partly";

/** "Is it really fixed?" A plain "it is fixed" counts too, but only as a short answer of its own. The caller is
 *  asked to confirm in any case. */
export function verdictOf(text: string): Verdict | null {
  const said = wordsOf(text);
  const answer = yesNo(text);
  if (said.some((w) => PARTLY.has(w))) return "partly";
  if (answer === false) return said.some((w) => WHOLLY.has(w)) ? "partly" : "no";
  if (answer === true) return "yes";
  const unclear = said.some((w) => YES.has(w) || NO.has(w));
  return !unclear && said.length <= 5 && said.some((w) => FIXED.has(w)) && !said.includes("mark") ? "yes" : null;
}

const has = (text: string, words: readonly string[]) => { const t = ` ${wordsOf(text).join(" ")}`; return new Set(words.map((w) => w.normalize("NFC")).filter((w) => t.includes(` ${w}`))).size; };
/** The one entry with the most matching words, or null when two are equally good. */
export function bestOf<K extends string>(text: string, table: Readonly<Partial<Record<K, readonly string[]>>>): K | null {
  const scores = (Object.entries(table) as [K, readonly string[]][]).map(([key, list]) => ({ key, n: has(text, list) })).filter((s) => s.n > 0).sort((a, b) => b.n - a.n);
  const [first, second] = scores;
  return first && first.n !== second?.n ? first.key : null;
}

export type Purpose = "report" | "answer";
export const PURPOSE: Record<Purpose, readonly string[]> = {
  report: ["report", "new", "complain", "problem", "file a", "शिकायत", "नई", "समस्या", "shikayat", "nayi"],
  answer: ["answer", "check", "existing", "already", "reference", "case number", "my case", "about a case", "call back", "calling back", "was fixed", "जवाब", "संदर्भ", "पुरान", "मामले", "jawab"],
};
export type Part = "what" | "where" | "when" | "urgency";
export const PART: Record<Part, readonly string[]> = {
  what: ["problem", "what", "description", "category", "text", "समस्या", "बात", "samasya"],
  where: ["place", "where", "ward", "area", "location", "address", "जगह", "वार्ड", "इलाक", "jagah"],
  when: ["time", "when", "since", "date", "days", "समय", "कब", "samay"],
  urgency: ["urgen", "danger", "emergency", "खतर", "ज़रूरी", "जरूरी", "khatra"],
};

/** Words that point to a category when no model is available, and that match an answer to a list. */
export const DEPARTMENT_WORDS: Readonly<Record<string, readonly string[]>> = {
  ROA: ["road", "street", "footpath", "pavement", "सड़क", "सड़क", "sadak"],
  WAT: ["water", "garbage", "drain", "sewage", "sanitation", "waste", "पानी", "कचरा", "नाली", "paani", "kachra"],
  ELE: ["electric", "power", "current", "meter", "voltage", "बिजली", "bijli"],
  HEA: ["health", "clinic", "hospital", "doctor", "medicine", "mosquito", "स्वास्थ्य", "अस्पताल", "दवा", "मच्छर"],
  PEN: ["pension", "पेंशन"],
  BAN: ["bank", "loan", "insurance", "बैंक", "बीमा", "लोन"],
  POS: ["post", "parcel", "courier", "money order", "letter", "डाक", "पार्सल"],
  RAI: ["train", "rail", "coach", "ट्रेन", "रेल"],
};
export const CATEGORY_WORDS: Readonly<Record<string, readonly string[]>> = {
  "Pothole": ["pothole", "pot hole", "crater", "hole in the road", "गड्ढ", "gadd"],
  "Streetlight not working": ["streetlight", "street light", "street lamp", "lamp post", "lamppost", "स्ट्रीट लाइट", "स्ट्रीटलाइट", "सड़क की लाइट", "बत्ती"],
  "Broken footpath": ["footpath", "pavement", "sidewalk", "फुटपाथ"],
  "Missing road sign": ["road sign", "sign board", "signboard", "traffic sign", "साइन"],
  "Garbage not collected": ["garbage", "trash", "rubbish", "waste", "कचरा", "कूड़ा", "कूड़ा", "kachra"],
  "Pipe leakage": ["pipe leak", "leak", "burst pipe", "pipe", "पाइप", "रिसाव"],
  "Drain overflow": ["drain", "sewage", "sewer", "manhole", "नाली", "सीवर", "मैनहोल"],
  "Water supply cut": ["no water", "water supply", "water cut", "पानी नहीं", "पानी की सप्लाई"],
  "Frequent power cuts": ["power cut", "no power", "power goes", "no electricity", "बिजली नहीं", "बिजली जाती", "बिजली कट"],
  "Unsafe wire or pole": ["wire", "cable", "electric pole", "transformer", "तार", "खंभा"],
  "Faulty meter": ["meter", "मीटर"],
  "Wrong electricity bill": ["electricity bill", "power bill", "बिजली का बिल", "बिजली बिल"],
  "Mosquito breeding": ["mosquito", "stagnant", "dengue", "मच्छर"],
  "Medicine out of stock": ["medicine", "tablets", "दवा"],
  "Clinic staff absent": ["no doctor", "doctor absent", "staff absent", "nurse", "डॉक्टर नहीं"],
  "Unclean health centre": ["dirty clinic", "dirty hospital", "unclean health", "गंदा अस्पताल"],
  "Pension not credited": ["pension not", "no pension", "पेंशन नहीं"],
  "Wrong pension amount": ["wrong pension", "less pension", "पेंशन कम"],
  "Arrears pending": ["arrears", "बकाया"],
  "Life certificate not accepted": ["life certificate", "जीवन प्रमाण"],
  "Account locked": ["account locked", "account blocked", "account frozen", "खाता बंद"],
  "Wrong bank charge": ["bank charge", "wrong charge", "deducted"],
  "Loan record error": ["loan", "लोन"],
  "Insurance claim delayed": ["insurance", "बीमा"],
  "Parcel lost": ["parcel lost", "lost parcel", "parcel missing", "पार्सल खो"],
  "Late delivery": ["late delivery", "delivery late", "parcel late", "not delivered"],
  "Wrong delivery": ["wrong delivery", "wrong address", "delivered to"],
  "Money order not received": ["money order", "मनी ऑर्डर"],
  "Unclean coach": ["dirty coach", "unclean coach", "dirty train", "गंदा कोच"],
  "Late train information": ["train late", "late train", "train delayed", "ट्रेन लेट"],
  "Refund not received": ["refund", "रिफंड"],
  "Broken station facility": ["station", "platform", "स्टेशन"],
};

const REPEAT = /^(please )?(repeat|say (that|it) again|again|pardon|sorry|what|दोबारा|फिर से|फिर से बोलिए|dobara)( please)?$/i;
const STOP = /^(please )?(stop|hang up|end( the)? call|cancel|goodbye|bye|quit|बंद करो|रुको|कॉल बंद)( please)?$/i;
const UNKNOWN = /\b(don ?t know|do not know|not sure|no idea|dont know|pata nahi)\b|पता नहीं|मालूम नहीं/i;
const plain = (text: string) => tidy(text).replace(/[’']/g, "").replace(/[.!?।]+$/, "");
export const wantsRepeat = (text: string): boolean => REPEAT.test(plain(text));
export const wantsStop = (text: string): boolean => STOP.test(plain(text));
export const saysUnknown = (text: string): boolean => UNKNOWN.test(plain(text));
