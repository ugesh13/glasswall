import type { Db } from "../db/types";
import { ApiError } from "./errors";

export interface Limit { name: string; max: number; seconds: number; per: "ip" | "person" }

export const LIMITS = {
  file: { name: "file", max: 5, seconds: 3600, per: "person" },
  closure: { name: "closure", max: 20, seconds: 3600, per: "person" },
  verify: { name: "verify", max: 10, seconds: 3600, per: "person" },
  act: { name: "act", max: 60, seconds: 3600, per: "person" },
  publicRead: { name: "public", max: 60, seconds: 60, per: "ip" },
  login: { name: "login", max: 10, seconds: 60, per: "ip" },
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

export async function takeToken(db: Db, key: string, limit: Limit): Promise<void> {
  const [row] = await db.asApp((tx) => tx.query<{ wait: number }>("select take_token($1, $2, $3) as wait", [key, limit.max, limit.seconds]));
  const wait = row?.wait ?? 0;
  if (wait > 0) throw new ApiError(429, "RATE_LIMITED", limit.name === "file" ? "Too many complaints, try later." : "Too many requests. Please wait a moment.", { retryAfter: wait });
}
