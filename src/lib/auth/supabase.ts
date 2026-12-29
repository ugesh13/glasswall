import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

interface CookieJar { getAll(): { name: string; value: string }[]; set(name: string, value: string, options: CookieOptions): unknown }

/** Used for sign-in and for checking who is signed in, never for data. The session lives in
 *  cookies that scripts in the page cannot read. */
export const authClient = (jar: CookieJar) =>
  createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" },
    cookies: { getAll: () => jar.getAll(), setAll: (list) => { for (const { name, value, options } of list) jar.set(name, value, options); } },
  });

export const hasSessionCookie = (jar: { getAll(): { name: string }[] }): boolean => jar.getAll().some((c) => /^sb-.+-auth-token/.test(c.name));
