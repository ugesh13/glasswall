import type { Tx } from "../db/types";
import { ApiError } from "./errors";

export interface Limit { name: string; max: number; seconds: number; per: "ip" | "person" }

export const LIMITS = {
  /** Complaints that were really filed. A duplicate warning or a mistake in the form does not count. */
  file: { name: "file", max: 5, seconds: 3600, per: "person" },
  /** Every request to file, whatever its answer. */
  fileTry: { name: "file-try", max: 30, seconds: 3600, per: "person" },
  closure: { name: "closure", max: 20, seconds: 3600, per: "person" },
  verify: { name: "verify", max: 10, seconds: 3600, per: "person" },
  act: { name: "act", max: 60, seconds: 3600, per: "person" },
  publicRead: { name: "public", max: 60, seconds: 60, per: "ip" },
  login: { name: "login", max: 10, seconds: 60, per: "ip" },
  /** Calls to the helpline: how many a network may start, how fast it may talk, and how often it may try a code. */
  call: { name: "call", max: 60, seconds: 3600, per: "ip" },
  callTurn: { name: "call-turn", max: 120, seconds: 60, per: "ip" },
  callCode: { name: "call-try", max: 30, seconds: 3600, per: "ip" },
} as const satisfies Record<string, Limit>;

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The address is stored only as a salted hash, and only inside the counter's name. */
export async function limitKey(limit: Limit, ip: string, personId: string | null, salt: string): Promise<string> {
  const network = (await sha256(`${salt}:${ip}`)).slice(0, 16);
  // Several judges may use the same demo person at once, so the network is part of that key too.
  return limit.per === "ip" ? `${limit.name}:${network}` : `${limit.name}:${personId}:${network}`;
}

/** The token is part of the transaction it is taken in. A route's own `limit` (handler.ts) has a transaction of
 *  its own, before the body is read, so every request counts, whatever its answer. A limit taken with `take(tx, ...)`
 *  inside the work counts only when that work is saved: if it fails, the token is given back. */
export async function takeToken(tx: Tx, key: string, limit: Limit): Promise<void> {
  const [row] = await tx.query<{ wait: number }>("select take_token($1, $2, $3) as wait", [key, limit.max, limit.seconds]);
  const wait = row?.wait ?? 0;
  if (wait > 0) throw new ApiError(429, "RATE_LIMITED", limit.name.startsWith("file") ? "Too many complaints, try later." : "Too many requests. Please wait a moment.", { retryAfter: wait });
}
