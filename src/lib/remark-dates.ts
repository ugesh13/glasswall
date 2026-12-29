/** Dates inside closure remarks, such as "28 Dec". A demo case is moved to today by the reset, so the
 *  day named in its remark has to move with it. The SQL function redate() follows the same rule. */
import { DAY, HOUR, MINUTE, type Ms } from "./clock";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DATE = new RegExp(`\\b\\d{1,2} (?:${MONTHS.join("|")})\\b`, "g");
const CLOCK = /\b([01]\d|2[0-3]):([0-5]\d)\b/;
const INDIA = 5.5 * HOUR;

export interface RemarkText { remark: string; evidenceNote: string | null }

/** The one day a closure names. Null when it names none, or several that must not be mixed up. */
export function dayNamed(t: RemarkText): string | null {
  const days = new Set(`${t.remark}\n${t.evidenceNote ?? ""}`.match(DATE));
  return days.size === 1 ? [...days][0]! : null;
}

const swap = (text: string, day: string): string => text.replace(DATE, day);

/** The same closure without its day, for recognising it on another day. */
export const withoutDay = (t: RemarkText): RemarkText => (dayNamed(t) ? { remark: swap(t.remark, "[date]"), evidenceNote: t.evidenceNote && swap(t.evidenceNote, "[date]") } : t);

/** Nobody reports work before it is done: names the last day that fits between filing and sending. */
export function redate<T extends RemarkText>(t: T, filedAt: Ms, sentAt: Ms): T {
  if (!dayNamed(t)) return t;
  const clock = CLOCK.exec(`${t.remark}\n${t.evidenceNote ?? ""}`);
  const sent = sentAt + INDIA;
  const startOf = (wall: number) => Math.floor(wall / DAY) * DAY;
  const today = startOf(sent);
  const done = today + (clock ? Number(clock[1]) * HOUR + Number(clock[2]) * MINUTE : 0);
  const at = new Date(Math.max(startOf(filedAt + INDIA), done <= sent ? today : today - DAY));
  const day = `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}`;
  return { ...t, remark: swap(t.remark, day), evidenceNote: t.evidenceNote && swap(t.evidenceNote, day) };
}

/** A saved explanation repeats the day of the remark it was written for. */
export const explainFor = (rationale: string, t: RemarkText): string => { const day = dayNamed(t); return day ? swap(rationale, day) : rationale; };
