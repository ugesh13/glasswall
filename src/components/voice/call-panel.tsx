"use client";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CallReply } from "@/lib/services/calls";
import type { Lang } from "@/lib/voice/hear";
import { Field, FormError } from "../forms/fields";
import { Icon } from "../icon";
import { Notice } from "../page-head";
import { HumanCheck } from "./human-check";
import { canHear, DEAF, type Deaf, hasVoice, LANGUAGES, listen, type Listener, onVoices, speak, wakeVoice } from "./speech";
import { Transcript } from "./transcript";
import { useCall } from "./use-call";

const never = () => () => {};
/** People say digits slowly and think while they describe something. A yes needs no waiting. */
const PAUSE: Partial<Record<CallReply["step"], number>> = { reference: 2600, code: 2600, what: 2200, info: 2200, where: 1500, when: 1500 };

export function CallPanel({ siteKey, action, hindiReviewed }: { siteKey: string | null; action: string; hindiReviewed: boolean }) {
  const { call, log, busy, failure, start, answer, hangUp } = useCall("/api/calls");
  const hears = useSyncExternalStore(never, canHear, () => null);
  const [lang, setLang] = useState<Lang>("en");
  const voice = useSyncExternalStore(onVoices, () => hasVoice(lang), () => null);
  const [token, setToken] = useState<string | null>(null);
  const [mode, setMode] = useState<"quiet" | "speaking" | "listening">("quiet");
  const [partial, setPartial] = useState("");
  const [draft, setDraft] = useState("");
  const [deaf, setDeaf] = useState<Deaf | null>(null);
  const [unheard, setUnheard] = useState(false);
  const [aloud, setAloud] = useState(true);
  /** A token of the check for robots counts once, so a new try needs a new one. */
  const [tries, setTries] = useState(0);
  const byVoice = useRef(false);
  const loud = useRef(true);
  const quiet = useRef<() => void>(() => {});
  const ear = useRef<Listener | null>(null);
  const panel = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const silence = () => { quiet.current(); quiet.current = () => {}; ear.current?.drop(); ear.current = null; setPartial(""); setUnheard(false); setMode("quiet"); };
  /** From here on the call goes on in writing, until somebody presses "Speak". */
  const toText = () => { silence(); byVoice.current = false; field.current?.focus(); };
  useEffect(() => () => { quiet.current(); ear.current?.drop(); }, []);
  // The button that was pressed is gone after an answer. The keyboard stays in the call.
  useEffect(() => { if (call && (document.activeElement === document.body || document.activeElement === null)) panel.current?.focus(); }, [call]);

  function hear(step: CallReply["step"], tongue: Lang) {
    silence();
    setDeaf(null);
    setMode("listening");
    ear.current = listen(tongue, PAUSE[step] ?? 900, {
      partial: (text) => { setUnheard(false); setPartial(text); },
      done: (text) => { ear.current = null; void reply(text, tongue); },
      deaf: (why) => { ear.current = null; toText(); setDeaf(why); },
      quiet: () => setUnheard(true),
    });
  }
  function present(r: CallReply, tongue: Lang) {
    const then = () => { setMode("quiet"); if (byVoice.current && r.step !== "end") hear(r.step, tongue); };
    if (!loud.current) { then(); return; }
    setMode("speaking");
    quiet.current = speak(r.say, tongue, then);
  }
  async function reply(text: string, tongue: Lang) {
    const said = text.trim();
    if (!said) return;
    silence();
    setDeaf(null);
    setDraft("");
    const r = await answer(said);
    if (r) present(r, tongue); else setDraft(said);
  }
  async function dial(withVoice: boolean) {
    byVoice.current = withVoice;
    loud.current = withVoice;
    setAloud(withVoice);
    setDeaf(null);
    setDraft("");
    if (withVoice) wakeVoice();
    const r = await start(lang, token ?? undefined);
    if (r) present(r, lang); else { setToken(null); setTries((n) => n + 1); }
  }

  if (!call) {
    const ready = hears !== null && !busy && (!siteKey || token !== null);
    return (
      <section aria-labelledby="dial" className="panel grid gap-6 sm:p-8">
        <h2 id="dial" className="text-xl">Start a call</h2>
        <fieldset className="grid gap-2">
          <legend className="field-label mb-2">Language</legend>
          <div className="flex flex-wrap gap-x-6">
            {LANGUAGES.map(([key, name]) => <label key={key} className="flex min-h-11 items-center gap-2"><input type="radio" name="lang" value={key} checked={lang === key} onChange={() => setLang(key)} className="size-5 accent-action" /><span lang={key}>{name}</span></label>)}
          </div>
        </fieldset>
        {hears === false && <Notice icon={<Icon name="pen" />}>This browser cannot turn speech into text. The call works all the same: read or listen, and type or choose your answers.</Notice>}
        {hears && voice === false && <p className="text-sm text-muted">This device has no voice for {lang === "hi" ? "Hindi" : "English"}, so the helpline answers in writing.</p>}
        {lang === "hi" && !hindiReviewed && <p className="text-sm text-muted">Hindi sentences are not yet reviewed by a native speaker.</p>}
        {siteKey && <HumanCheck key={tries} siteKey={siteKey} action={action} onToken={setToken} />}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-main text-lg" disabled={!ready} onClick={() => void dial(hears === true)}><Icon name="phone" />{busy ? "Calling…" : "Call the Glass Wall helpline"}</button>
          {hears && <button type="button" className="btn" disabled={!ready} onClick={() => void dial(false)}><Icon name="pen" />Type instead</button>}
        </div>
        <FormError failure={failure} />
        <a href="/call/check" className="link w-fit">Test the microphone first</a>
      </section>
    );
  }

  /** The helpline often starts to listen by itself. A press on "Speak" in that moment must not stop it again. */
  const talk = () => {
    if (mode !== "listening") { byVoice.current = true; hear(call.step, lang); }
    else if (partial) ear.current?.finish();
    else if ((ear.current?.age() ?? 0) > 600) silence();
  };
  const over = call.step === "end";
  const state: ReactNode = busy ? "One moment…" : mode === "speaking" ? "The helpline is speaking. You can answer at any time." : mode === "listening" ? (partial ? <>Listening: <span lang={lang}>“{partial}”</span></> : "Listening. Please speak now.") : over ? "The call has ended." : "Your turn.";
  return (
    <section ref={panel} tabIndex={-1} aria-labelledby="line" className="panel grid gap-5 outline-none sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="line" className="text-xl">{over ? "Call ended" : "You are on the line"}</h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {voice && !over && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-action" checked={aloud} onChange={(e) => { setAloud(e.target.checked); loud.current = e.target.checked; if (!e.target.checked && mode === "speaking") silence(); }} />Read aloud</label>}
          <button type="button" className={over ? "btn btn-main" : "btn btn-danger"} onClick={() => { silence(); setDeaf(null); setToken(null); hangUp(); }}>{over ? "New call" : "Hang up"}</button>
        </div>
      </div>
      <Transcript log={log} lang={lang} className="max-h-[26rem] min-h-48" />
      {call.result && <Outcome result={call.result} />}
      {/* Not a live region: the new lines above are read out already, and the words while listening would interrupt them. */}
      <p className="flex min-h-6 items-start gap-2 font-medium"><Icon name={mode === "listening" ? "mic" : mode === "speaking" ? "sound" : over ? "check" : "answer"} className="mt-1 shrink-0 text-action" /><span>{state}</span></p>
      {!over && (
        <>
          {call.choices.length > 0 && <div role="group" aria-label="Quick answers" className="flex flex-wrap gap-2">{call.choices.map((c) => <button key={c.text} type="button" lang={lang} className="btn" disabled={busy} onClick={() => void reply(c.text, lang)}>{c.label}</button>)}</div>}
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void reply(draft, lang); }}>
            <Field label="Or type your answer">
              {(p) => <input {...p} ref={field} className="input" lang={lang} autoComplete="off" maxLength={600} inputMode={call.step === "reference" || call.step === "code" ? "numeric" : "text"} value={draft} onChange={(e) => { setDraft(e.target.value); if (mode !== "quiet") silence(); }} />}
            </Field>
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="btn" disabled={busy || draft.trim() === ""}><Icon name="send" />Send</button>
              {hears && <button type="button" className="btn btn-main" disabled={busy} onClick={talk}><Icon name={mode === "listening" ? "check" : "mic"} />{mode !== "listening" ? "Speak" : partial ? "Done speaking" : "Stop listening"}</button>}
              {hears && <button type="button" className="btn" onClick={() => { setDeaf(null); toText(); }}><Icon name="pen" />Type instead</button>}
            </div>
          </form>
        </>
      )}
      {unheard && !over && <Notice role="status" icon={<Icon name="mic" />}>I do not hear anything yet. Speak now, or press “Type instead”.</Notice>}
      {deaf && !over && <Notice role="alert" tone="unproven" icon={<Icon name="alert" />}>{DEAF[deaf]}</Notice>}
      <FormError failure={failure} />
    </section>
  );
}

function Outcome({ result }: { result: NonNullable<CallReply["result"]> }) {
  return (
    <div className="grid gap-4 rounded-lg border-2 border-teal p-5">
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        <div><dt className="text-sm text-muted">Case number</dt><dd className="num font-semibold whitespace-nowrap sm:text-lg">{result.refNo}</dd></div>
        {result.code && <div><dt className="text-sm text-muted">Your secret code</dt><dd className="num text-lg font-semibold tracking-[0.15em]">{result.code}</dd></div>}
      </dl>
      {result.code && <p>Write both down. With them you can call again and say whether the problem was really fixed. We cannot show the code a second time.</p>}
      <a href={result.path} target="_blank" rel="noopener" className="link w-fit">See the case on its public page (new tab)</a>
    </div>
  );
}
