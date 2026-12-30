"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

export interface Failure { code: string; message: string; fields?: Record<string, string>; existing?: { id: string; refNo: string }; reported?: { refNo: string; people: number }; requestId?: string }
const OFFLINE: Failure = { code: "NETWORK", message: "No answer from the server. Check your connection. Your text is still here, so you can try again." };

/** Sends JSON to one of our own routes, then reloads the page's data. One request at a time, and a
 *  failed one never empties the form. */
export function useApi() {
  const router = useRouter();
  const [failure, setFailure] = useState<Failure | null>(null);
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const locked = useRef(false);

  async function send<T = Record<string, unknown>>(path: string, body: unknown = {}, options: { method?: "POST" | "DELETE"; refresh?: boolean } = {}): Promise<T | null> {
    if (locked.current) return null;
    locked.current = true;
    setSending(true);
    setFailure(null);
    try {
      const response = await fetch(path, { method: options.method ?? "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (response.status === 401) { router.push(`/login?next=${encodeURIComponent(location.pathname)}`); return null; }
      const answer = response.status === 204 ? {} : ((await response.json().catch(() => null)) as { error?: Failure } | null);
      if (!response.ok || answer === null) {
        setFailure(answer?.error ?? { code: "INTERNAL", message: "Something went wrong on our side. Please try again." });
        // The case moved on while this page was open: show the visitor where it stands now.
        if (answer?.error?.code === "CONFLICT") startRefresh(() => router.refresh());
        return null;
      }
      if (options.refresh !== false) startRefresh(() => router.refresh());
      return answer as T;
    } catch {
      setFailure(OFFLINE);
      return null;
    } finally {
      locked.current = false;
      setSending(false);
    }
  }
  return { send, failure, clear: () => setFailure(null), busy: sending || refreshing };
}

/** After a refused form, puts the cursor into the first field that needs a correction. */
export function useFocusInvalid(failure: Failure | null) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (failure?.fields) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(); }, [failure]);
  return form;
}
