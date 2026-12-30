import "server-only";
import { z } from "zod";
import type { Env } from "../env";
import { ApiError } from "./errors";

/** Both halves or nothing. Without the check, the rate limits still protect the helpline. */
export const turnstileOf = (e: Pick<Env, "TURNSTILE_SITE_KEY" | "TURNSTILE_SECRET">): { siteKey: string; secret: string } | null =>
  e.TURNSTILE_SITE_KEY && e.TURNSTILE_SECRET ? { siteKey: e.TURNSTILE_SITE_KEY, secret: e.TURNSTILE_SECRET } : null;

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const Verdict = z.object({ success: z.boolean(), action: z.string().nullish() });
/** The action the widget on /call signs, so that a token from another page of ours would not fit. */
export const CALL_ACTION = "call";

/** Cloudflare's check that a person, not a program, starts the call. No secret in the settings: no check.
 *  Anything but a clear yes is a no. */
export async function assertHuman(secret: string | null, token: string | undefined, ip: string, ask: typeof fetch = fetch): Promise<void> {
  if (!secret) return;
  const refuse = () => new ApiError(403, "FORBIDDEN", "We could not check that you are a person. Please reload the page and try again.");
  if (!token) throw refuse();
  try {
    const response = await ask(VERIFY_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret, response: token, ...(ip !== "local" && { remoteip: ip }) }), signal: AbortSignal.timeout(6000) });
    const verdict = Verdict.safeParse(await response.json());
    // Cloudflare's test keys send no action.
    if (verdict.success && verdict.data.success && (!verdict.data.action || verdict.data.action === CALL_ACTION)) return;
  } catch { /* no answer is not a yes */ }
  throw refuse();
}
