"use client";
import { useEffect, useRef } from "react";
import type { Lang } from "@/lib/voice/hear";
import type { LogLine } from "./use-call";

/** The call in writing. Screen readers read new lines by themselves. */
export function Transcript({ log, lang, className = "" }: { log: readonly LogLine[]; lang: Lang; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [log]);
  return (
    <div ref={box} role="log" aria-label="The call in writing" tabIndex={0} className={`grid content-start gap-3 overflow-y-auto rounded border border-line bg-alt p-4 ${className}`}>
      {log.length === 0 && <p className="text-muted">The conversation appears here.</p>}
      {log.map((l, i) => (
        <p key={i} className={l.who === "caller" ? "border-l-2 border-teal pl-3 font-medium" : "pl-3.5"}>
          {log[i - 1]?.who !== l.who && <span className="block text-sm font-normal text-muted">{l.who === "caller" ? "You" : "Helpline"}</span>}
          <span lang={lang}>{l.text}</span>
        </p>
      ))}
    </div>
  );
}
