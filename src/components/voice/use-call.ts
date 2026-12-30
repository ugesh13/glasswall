"use client";
import { useRef, useState } from "react";
import type { CallReply } from "@/lib/services/calls";
import type { Lang } from "@/lib/voice/hear";
import type { Failure } from "../forms/use-api";

export interface LogLine { who: "helpline" | "caller"; text: string }
const OFFLINE: Failure = { code: "NETWORK", message: "No answer from the server. Check your connection. Your answer is still here, so you can send it again." };

async function post(path: string, body: unknown): Promise<{ reply: CallReply } | { failure: Failure; again: boolean }> {
  try {
    const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const answer = (await response.json().catch(() => null)) as (CallReply & { error?: Failure }) | null;
    if (response.ok && answer) return { reply: answer };
    return { failure: answer?.error ?? { code: "INTERNAL", message: "Something went wrong on our side. Please try again." }, again: response.status >= 500 };
  } catch {
    return { failure: OFFLINE, again: true };
  }
}

/** One call: what was said so far, and the next answer. The server keeps the state. A lost answer is asked
 *  for again with the same number, so nothing can happen twice. */
export function useCall(startPath: string) {
  const [call, setCall] = useState<CallReply | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const open = useRef<CallReply | null>(null);
  /** Changes when somebody hangs up, so that a late answer of the old call is ignored. */
  const line = useRef(0);
  const locked = useRef(false);

  async function run(send: () => ReturnType<typeof post>, said: string | null): Promise<CallReply | null> {
    if (locked.current) return null;
    locked.current = true;
    const mine = line.current;
    setBusy(true);
    setFailure(null);
    if (said !== null) setLog((l) => [...l, { who: "caller", text: said }]);
    const got = await send();
    if (mine !== line.current) return null;
    locked.current = false;
    setBusy(false);
    if ("failure" in got) {
      setFailure(got.failure);
      if (said !== null) setLog((l) => l.slice(0, -1));
      return null;
    }
    open.current = got.reply;
    setCall(got.reply);
    setLog((l) => [...l, ...got.reply.say.map((s) => ({ who: "helpline" as const, text: s.text }))]);
    return got.reply;
  }

  return {
    call, log, busy, failure,
    start(lang: Lang, token?: string) { setLog([]); return run(() => post(startPath, { lang, ...(token && { token }) }), null); },
    async answer(text: string): Promise<CallReply | null> {
      const now = open.current;
      if (!now) return null;
      const send = () => post(`/api/calls/${now.id}/turns`, { turn: now.turn, text });
      return run(async () => { const first = await send(); return "failure" in first && first.again ? send() : first; }, text);
    },
    hangUp() { line.current += 1; locked.current = false; open.current = null; setCall(null); setLog([]); setBusy(false); setFailure(null); },
  };
}
