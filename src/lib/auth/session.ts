import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { type Session, sessionFromClaims } from "./claims";
import { authClient, hasSessionCookie } from "./supabase";

/** Who is signed in, or null. The token's signature is checked on every request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  if (!hasSessionCookie(jar)) return null;
  const client = authClient({
    getAll: () => jar.getAll(),
    // Pages may not write cookies. The middleware has already refreshed the session by then.
    set: (name, value, options) => { try { jar.set(name, value, options); } catch { /* read-only here */ } },
  });
  const { data, error } = await client.auth.getClaims();
  return error || !data ? null : sessionFromClaims(data.claims);
});
