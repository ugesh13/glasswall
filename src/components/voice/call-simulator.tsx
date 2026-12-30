"use client";
import { useEffect, useRef, useState } from "react";
import type { CallReply } from "@/lib/services/calls";
import { Field, FormError } from "../forms/fields";
import { Icon } from "../icon";
import { Transcript } from "./transcript";
import { useCall } from "./use-call";

type Script = Partial<Record<CallReply["step"], string>>;
const REPORT: Script = {
  consent: "Yes", purpose: "I want to report a problem", what: "The street light on pole 77 near the park gate in Hebbal has been off for two weeks. The lane is dark at night.",
  where: "Hebbal", when: "For two weeks", department: "Roads and street lights", category: "Streetlight not working", urgency: "No", read_back: "Yes", same_problem: "No",
};
const answers = (number: string, code: string): Script => ({
  consent: "Yes", purpose: "I want to answer about a case", reference: number, code, verdict: "No", verdict_check: "Yes", info: "The pole is opposite the park gate.",
});
/** Time to read a line before the next answer comes. */
const PACE = 1100;

/** Plays a written conversation through the same helpline as /call, without a microphone. */
export function CallSimulator() {
  const { call, log, busy, failure, start, answer } = useCall("/api/admin/calls");
  const [number, setNumber] = useState("");
  const [code, setCode] = useState("");
  const [playing, setPlaying] = useState(false);
  const [stuck, setStuck] = useState(false);
  const run = useRef(0);
  useEffect(() => () => { run.current += 1; }, []);

  async function play(script: Script) {
    const mine = ++run.current;
    setPlaying(true);
    setStuck(false);
    let reply = await start("en");
    // A call has at most as many answers as it has questions, asked twice.
    for (let i = 0; reply && reply.step !== "end" && i < 24; i++) {
      await new Promise((r) => window.setTimeout(r, PACE));
      if (mine !== run.current) return;
      const next = script[reply.step];
      if (next === undefined) { setStuck(true); break; }
      reply = await answer(next);
    }
    if (mine !== run.current) return;
    if (reply?.result?.code) { setNumber(reply.result.refNo); setCode(reply.result.code); }
    setPlaying(false);
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.5fr]">
      <div className="grid gap-7">
        <div className="grid gap-3">
          <h3 className="text-lg">First call: report a problem</h3>
          <p className="text-muted">Files a real case of this demo about a streetlight. OFF-014 finds it in the queue.</p>
          <button type="button" className="btn btn-main w-fit" disabled={playing || busy} onClick={() => void play(REPORT)}><Icon name="phone" />Play the first call</button>
        </div>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void play(answers(number, code)); }}>
          <div className="grid gap-2"><h3 className="text-lg">Second call: “no, it is not fixed”</h3><p className="text-muted">Works after an officer has closed the case and the audit has let the closure pass.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Case number">{(p) => <input {...p} className="input" autoComplete="off" spellCheck={false} value={number} onChange={(e) => setNumber(e.target.value)} />}</Field>
            <Field label="Secret code">{(p) => <input {...p} className="input" autoComplete="off" inputMode="numeric" maxLength={12} value={code} onChange={(e) => setCode(e.target.value)} />}</Field>
          </div>
          <button type="submit" className="btn w-fit" disabled={playing || busy || !number.trim() || !code.trim()}><Icon name="phone" />Play the second call</button>
        </form>
        <FormError failure={failure} />
      </div>
      <div className="grid gap-3">
        <Transcript log={log} lang="en" className="h-[26rem]" />
        <p role="status" className="min-h-6 text-sm text-muted">{playing ? "The call is running…" : stuck ? "The script has no answer to this question, so the call stops here." : call?.step === "end" ? "The call has ended." : "No call yet."}</p>
        {call?.result && <p>Case <a href={call.result.path} className="link num">{call.result.refNo}</a>{call.result.code && <>, secret code <span className="num font-semibold">{call.result.code}</span></>}</p>}
      </div>
    </div>
  );
}
