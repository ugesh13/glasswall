"use client";
import { useEffect, useRef, useState } from "react";

interface Turnstile { render(box: HTMLElement, options: Record<string, unknown>): string; remove(id: string): void }
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const widget = () => (window as unknown as { turnstile?: Turnstile }).turnstile;
let loading: Promise<void> | null = null;

function load(): Promise<void> {
  loading ??= new Promise((ready, fail) => {
    if (widget()) { ready(); return; }
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => ready();
    script.onerror = () => { loading = null; script.remove(); fail(new Error("blocked")); };
    document.head.appendChild(script);
  });
  return loading;
}

/** Cloudflare Turnstile. It usually needs no click. The server checks the token once more. */
export function HumanCheck({ siteKey, action, onToken }: { siteKey: string; action: string; onToken(token: string | null): void }) {
  const box = useRef<HTMLDivElement>(null);
  const tell = useRef(onToken);
  const [failed, setFailed] = useState(false);
  useEffect(() => { tell.current = onToken; }, [onToken]);
  useEffect(() => {
    let id: string | null = null, gone = false;
    const lost = () => { tell.current(null); setFailed(true); };
    load().then(() => {
      if (gone || !box.current) return;
      id = widget()!.render(box.current, { sitekey: siteKey, action, theme: "light", size: "flexible", callback: (token: string) => { setFailed(false); tell.current(token); }, "expired-callback": () => tell.current(null), "error-callback": lost });
    }).catch(lost);
    return () => { gone = true; if (id) widget()?.remove(id); };
  }, [siteKey, action]);
  return (
    <div className="grid gap-2">
      <div ref={box} className="min-h-[65px]" />
      {failed && <p role="alert" className="field-error">The check for robots did not load. Reload the page, or use the form after a login.</p>}
    </div>
  );
}
