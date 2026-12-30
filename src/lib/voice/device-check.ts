import type { Deaf } from "@/components/voice/speech";
import type { Lang } from "./hear";

/** The sentence for both tests. */
export const SAMPLE: Record<Lang, string> = { en: "The street light near the park is off.", hi: "पार्क के पास की बत्ती बंद है।" };

/** What the page /call/check found out about this browser. Null means: not tried, or the browser does not tell. */
export interface Facts {
  agent: string; lang: Lang; secure: boolean; recognition: boolean;
  permission: "granted" | "denied" | "prompt" | null;
  /** The listening test: did it begin, and what came back? */
  began: boolean; heard: { text: string } | { why: Deaf } | null;
  voice: boolean; played: "yes" | "no" | "ask" | null;
}
export type Mark = "pass" | "fail" | "unknown";
export interface Finding { name: string; mark: Mark; text: string }

const SYSTEMS: [RegExp, string][] = [[/iphone|ipad/i, "iPhone or iPad"], [/android/i, "Android"], [/windows/i, "Windows"], [/mac os/i, "Mac"], [/linux|cros/i, "Linux"]];
/** The order matters: Edge, Opera and Samsung also call themselves Chrome, and Chrome calls itself Safari. */
const BROWSERS: [RegExp, string][] = [[/edga?\/(\d+)/i, "Edge"], [/opr\/(\d+)/i, "Opera"], [/samsungbrowser\/(\d+)/i, "Samsung Internet"], [/(?:firefox|fxios)\/(\d+)/i, "Firefox"], [/(?:chrome|crios)\/(\d+)/i, "Chrome"], [/version\/(\d+).*safari/i, "Safari"]];
export function browserOf(agent: string): { name: string; text: string } {
  const found = BROWSERS.map(([is, name]) => ({ name, version: is.exec(agent)?.[1] })).find((b) => b.version);
  const system = SYSTEMS.find(([is]) => is.test(agent))?.[1];
  return { name: found?.name ?? "unknown", text: `${found ? `${found.name} ${found.version}` : "A browser we do not know"}${system ? ` on ${system}` : ""}` };
}

const REMEDY: Record<Deaf, string> = {
  blocked: "The browser refused the microphone. Press the sign next to the web address, allow the microphone, and test again. Or type your answers.",
  no_mic: "The browser found no microphone, or another program is using it. Connect one, close other calls, and test again. Or type your answers.",
  silent: "The browser listened, but heard no words. Speak louder, check which microphone is chosen, and test again. Or type your answers.",
  offline: "The speech service did not answer. In Chrome that is a service of Google, and some networks block it. Try another network, for example a phone hotspot. Or type your answers.",
  language: "This browser cannot understand the chosen language. Choose the other one, or type your answers.",
  failed: "The browser could not turn speech into text. Use Chrome, or type your answers.",
};
const LANGUAGE: Record<Lang, string> = { en: "English", hi: "Hindi" };

export function findings(f: Facts): Finding[] {
  const browser = browserOf(f.agent);
  return [
    { name: "Browser", mark: browser.name === "Chrome" ? "pass" : "unknown", text: browser.name === "Chrome" ? `${browser.text}.` : `${browser.text}. We tried the helpline in Chrome only. If something fails here, use Chrome.` },
    f.secure ? { name: "Safe connection", mark: "pass", text: "The page came over a safe connection, so the browser may use the microphone." }
      : { name: "Safe connection", mark: "fail", text: "The browser allows the microphone only on addresses that start with https. Open the page with https." },
    f.recognition ? { name: "Speech to text", mark: "pass", text: "This browser offers it." }
      : { name: "Speech to text", mark: "fail", text: "This browser does not offer it. Use Chrome, or type your answers." },
    f.permission === "granted" ? { name: "Permission for the microphone", mark: "pass", text: "Allowed for this website." }
      : f.permission === "denied" ? { name: "Permission for the microphone", mark: "fail", text: REMEDY.blocked }
        : { name: "Permission for the microphone", mark: "unknown", text: f.permission === "prompt" ? "Not asked yet. The browser asks when you test the microphone. Choose “Allow”." : "This browser does not tell us. Test the microphone to find out." },
    f.heard === null ? { name: "Listening", mark: "unknown", text: f.began ? "The browser is listening. Say one sentence now." : "Not tested yet. Press “Test the microphone”." }
      : "text" in f.heard ? { name: "Listening", mark: "pass", text: `The browser understood: “${f.heard.text}”` }
        : { name: "Listening", mark: "fail", text: `${f.began ? "" : "Listening did not begin. "}${REMEDY[f.heard.why]}` },
    !f.voice ? { name: "Reading aloud", mark: "fail", text: `This device has no voice for ${LANGUAGE[f.lang]}. The helpline then answers in writing.` }
      : f.played === "yes" ? { name: "Reading aloud", mark: "pass", text: "You heard the sentence." }
        : f.played === "no" ? { name: "Reading aloud", mark: "fail", text: "Turn up the volume and check which speaker is chosen. The helpline also shows every sentence in writing." }
          : { name: "Reading aloud", mark: "unknown", text: f.played === "ask" ? "Did you hear the sentence?" : `There is a voice for ${LANGUAGE[f.lang]}. Press “Play a sentence”.` },
  ];
}

/** One sentence for the whole device. "Works" only after words really came back. */
export function verdictFor(f: Facts): Finding {
  const speaking = findings(f).filter((x) => x.name !== "Browser" && x.name !== "Reading aloud");
  if (speaking.some((x) => x.mark === "fail")) return { name: "Result", mark: "fail", text: "Speaking does not work here right now. The call still works: type or choose your answers." };
  if (f.heard && "text" in f.heard) return { name: "Result", mark: "pass", text: "Speaking works in this browser." };
  return { name: "Result", mark: "unknown", text: "Not known yet. Test the microphone." };
}
