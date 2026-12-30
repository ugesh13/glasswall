"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type Facts, findings, type Mark, SAMPLE, verdictFor } from "@/lib/voice/device-check";
import type { Lang } from "@/lib/voice/hear";
import { Icon } from "../icon";
import { Notice } from "../page-head";
import { canHear, canSpeak, hasVoice, LANGUAGES, listen, type Listener, onVoices, speak, wakeVoice } from "./speech";

const never = () => () => {};
const MARK: Record<Mark, { label: string; tone: string; icon: "check" | "cross" | "ask" }> = {
  pass: { label: "Pass", tone: "proven", icon: "check" }, fail: { label: "Fail", tone: "breach", icon: "cross" }, unknown: { label: "Unknown", tone: "unproven", icon: "ask" },
};

/** Shows on this device, before a demo, what the helpline can use: no login, no complaint, nothing stored. */
export function CallCheck({ hindiReviewed }: { hindiReviewed: boolean }) {
  const [lang, setLang] = useState<Lang>("en");
  const agent = useSyncExternalStore(never, () => navigator.userAgent, () => "");
  const secure = useSyncExternalStore(never, () => window.isSecureContext, () => true);
  const recognition = useSyncExternalStore(never, canHear, () => true);
  const voice = useSyncExternalStore(onVoices, () => hasVoice(lang), () => true);
  const [permission, setPermission] = useState<Facts["permission"]>(null);
  const [began, setBegan] = useState(false);
  const [listening, setListening] = useState(false);
  const [unheard, setUnheard] = useState(false);
  const [heard, setHeard] = useState<Facts["heard"]>(null);
  const [played, setPlayed] = useState<Facts["played"]>(null);
  const ear = useRef<Listener | null>(null);
  const quiet = useRef<() => void>(() => {});

  useEffect(() => {
    let status: PermissionStatus | null = null, gone = false;
    const read = () => { if (status) setPermission(status.state); };
    // Not every browser can tell. Then the answer stays "unknown".
    navigator.permissions?.query({ name: "microphone" as PermissionName }).then((s) => { if (gone) return; status = s; read(); s.addEventListener("change", read); }).catch(() => {});
    return () => { gone = true; status?.removeEventListener("change", read); quiet.current(); ear.current?.drop(); };
  }, []);

  const rest = () => { quiet.current(); quiet.current = () => {}; ear.current?.drop(); ear.current = null; setListening(false); setUnheard(false); };
  function testEar() {
    rest();
    setHeard(null);
    setBegan(false);
    setListening(true);
    const done = (result: Facts["heard"]) => { ear.current = null; setListening(false); setUnheard(false); setHeard(result); };
    ear.current = listen(lang, 1500, { started: () => setBegan(true), partial: () => setUnheard(false), quiet: () => setUnheard(true), done: (text) => { setBegan(true); done({ text }); }, deaf: (why) => done({ why }) });
  }
  function testVoice() {
    rest();
    setPlayed(null);
    if (canSpeak()) wakeVoice();
    quiet.current = speak([{ text: SAMPLE[lang] }], lang, () => setPlayed("ask"));
  }

  const facts: Facts = { agent, lang, secure, recognition, permission, began, heard, voice, played };
  const all = verdictFor(facts);
  return (
    <section aria-labelledby="test" className="panel grid gap-6 sm:p-8">
      <h2 id="test" className="text-xl">Test this device</h2>
      <fieldset className="grid gap-2">
        <legend className="field-label mb-2">Language</legend>
        <div className="flex flex-wrap gap-x-6">
          {LANGUAGES.map(([key, name]) => <label key={key} className="flex min-h-11 items-center gap-2"><input type="radio" name="lang" value={key} checked={lang === key} onChange={() => { rest(); setLang(key); setHeard(null); setBegan(false); setPlayed(null); }} className="size-5 accent-action" /><span lang={key}>{name}</span></label>)}
        </div>
        {lang === "hi" && !hindiReviewed && <p className="text-sm text-muted">Hindi sentences are not yet reviewed by a native speaker.</p>}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-main" disabled={!recognition} onClick={() => (listening ? rest() : testEar())}><Icon name="mic" />{listening ? "Stop listening" : "Test the microphone"}</button>
        <button type="button" className="btn" disabled={!voice} onClick={testVoice}><Icon name="sound" />Play a sentence</button>
      </div>
      {listening && <Notice role="status" icon={<Icon name="mic" />}>{unheard ? "I do not hear anything yet. Speak now, a little louder." : <>Listening. Please say: <span lang={lang}>“{SAMPLE[lang]}”</span></>}</Notice>}
      <ul className="grid gap-4">
        {findings(facts).map((f) => (
          <li key={f.name} className="grid gap-1.5 border-t border-line pt-4">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><span className="font-semibold">{f.name}</span><MarkChip mark={f.mark} /></p>
            <p className="break-words">{f.text}</p>
            {f.name === "Reading aloud" && played === "ask" && <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-small" onClick={() => setPlayed("yes")}>Yes, I heard it</button><button type="button" className="btn btn-small" onClick={() => setPlayed("no")}>No, I heard nothing</button></div>}
          </li>
        ))}
      </ul>
      <Notice role="status" tone={all.mark === "pass" ? "proven" : all.mark === "fail" ? "breach" : "unproven"} icon={<Icon name={MARK[all.mark].icon} />}><p className="font-medium">{all.text}</p></Notice>
    </section>
  );
}

const MarkChip = ({ mark }: { mark: Mark }) => <span className={`chip tone-${MARK[mark].tone}`}><Icon name={MARK[mark].icon} size={14} />{MARK[mark].label}</span>;
