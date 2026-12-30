import type { Lang } from "@/lib/voice/hear";
import type { Line } from "@/lib/voice/say";

/** The two halves of a voice call that a browser may bring along: it can turn speech into text, and text
 *  into speech. Both are optional. Without them the same call works with a text box (docs/Phone.md). */
const TONGUE: Record<Lang, string> = { en: "en-IN", hi: "hi-IN" };

interface Heard { readonly 0: { readonly transcript: string } }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<Heard> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type Recogniser = new () => Recognition;

function recogniser(): Recogniser | null {
  const w = window as unknown as { SpeechRecognition?: Recogniser; webkitSpeechRecognition?: Recogniser };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
export const canHear = (): boolean => recogniser() !== null;
export const canSpeak = (): boolean => "speechSynthesis" in window;

/** An English voice cannot read Hindi, so without a fitting voice the text stays on the screen only. */
function voiceFor(lang: Lang): SpeechSynthesisVoice | null {
  const voices = speechSynthesis.getVoices().map((v) => ({ v, tag: v.lang.replace("_", "-").toLowerCase() }));
  return (voices.find((x) => x.tag === TONGUE[lang].toLowerCase()) ?? voices.find((x) => x.tag.startsWith(lang)))?.v ?? null;
}
export const hasVoice = (lang: Lang): boolean => canSpeak() && voiceFor(lang) !== null;

/** A few browsers stay silent until the first sentence comes straight from a click. */
export function wakeVoice(): void {
  if (canSpeak()) speechSynthesis.speak(new SpeechSynthesisUtterance(" "));
}

const START_WITHIN = 4000;
/** Reads one line after the other. Long texts stop halfway in Chrome, and sometimes no "end" arrives, so
 *  every line has a time limit. Returns the function that stops the reading. */
export function speak(lines: readonly Line[], lang: Lang, done: () => void): () => void {
  let stopped = false, timer = 0, at = -1;
  const finish = () => { if (!stopped) { stopped = true; window.clearTimeout(timer); done(); } };
  const voice = canSpeak() ? voiceFor(lang) : null;
  if (!voice) { timer = window.setTimeout(finish, 0); return () => { stopped = true; window.clearTimeout(timer); }; }

  const next = (from: number) => {
    if (stopped || from !== at) return;
    window.clearTimeout(timer);
    at += 1;
    const line = lines[at], mine = at;
    if (!line) { finish(); return; }
    const said = new SpeechSynthesisUtterance(line.speak ?? line.text);
    said.voice = voice;
    said.lang = voice.lang;
    said.rate = 1.1;
    said.onstart = () => { if (mine === at) { window.clearTimeout(timer); timer = window.setTimeout(() => next(mine), 3000 + said.text.length * 130); } };
    said.onend = () => next(mine);
    said.onerror = () => next(mine);
    // This device has a voice but does not speak: stop trying instead of waiting for every line.
    timer = window.setTimeout(() => { if (mine === at) { speechSynthesis.cancel(); finish(); } }, START_WITHIN);
    speechSynthesis.speak(said);
  };
  speechSynthesis.cancel();
  next(-1);
  return () => { stopped = true; window.clearTimeout(timer); speechSynthesis.cancel(); };
}

export type Deaf = "blocked" | "silent" | "failed";
const REASON: Record<string, Deaf> = { "not-allowed": "blocked", "service-not-allowed": "blocked", "audio-capture": "blocked", "no-speech": "silent" };
const LONGEST_ANSWER = 45_000;

export interface Listener { finish(): void; drop(): void; /** Milliseconds since it began. */ age(): number }
/** Listens to one answer. It ends after `pause` milliseconds of silence, or when `finish` is called. */
export function listen(lang: Lang, pause: number, on: { partial(text: string): void; done(text: string): void; deaf(why: Deaf): void }): Listener {
  const Recogniser = recogniser();
  if (!Recogniser) { on.deaf("failed"); return { finish() {}, drop() {}, age: () => 0 }; }
  const ear = new Recogniser(), began = performance.now();
  let text = "", over = false, why: Deaf = "silent", timer = window.setTimeout(() => ear.stop(), LONGEST_ANSWER);
  ear.lang = TONGUE[lang];
  // Chrome on Android repeats words when it listens on and on.
  ear.continuous = !/android/i.test(navigator.userAgent);
  ear.interimResults = true;
  ear.maxAlternatives = 1;
  ear.onresult = ({ results }) => {
    text = Array.from(results, (r) => r[0].transcript).join(" ").replace(/\s+/g, " ").trim();
    if (over) return;
    on.partial(text);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => ear.stop(), pause);
  };
  ear.onerror = ({ error }) => { why = REASON[error] ?? "failed"; };
  ear.onend = () => {
    window.clearTimeout(timer);
    if (over) return;
    over = true;
    if (text) on.done(text); else on.deaf(why);
  };
  try { ear.start(); } catch { over = true; window.clearTimeout(timer); on.deaf("failed"); }
  return { finish: () => ear.stop(), drop: () => { over = true; window.clearTimeout(timer); ear.abort(); }, age: () => performance.now() - began };
}
