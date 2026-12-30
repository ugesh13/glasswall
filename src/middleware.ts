import { type NextRequest, NextResponse } from "next/server";
import { sessionFromClaims } from "@/lib/auth/claims";
import { rolesFor } from "@/lib/auth/next-path";
import { turnstileOf } from "@/lib/api/turnstile";
import { authClient, hasSessionCookie } from "@/lib/auth/supabase";
import { env } from "@/lib/env";

/** Runs before every page: keeps the session fresh, keeps people out of areas that are not theirs,
 *  and sets the script policy. It is a convenience. Every page and route checks again. */
export async function middleware(request: NextRequest): Promise<NextResponse> {
  const nonce = btoa(crypto.randomUUID());
  const { pathname } = request.nextUrl;
  const policy = contentPolicy(nonce, pathname === "/call" && turnstileOf(env()) !== null);
  const headers = new Headers(request.headers);
  headers.set("content-security-policy", policy);
  headers.set("x-nonce", nonce);

  const roles = rolesFor(pathname);
  const fresh: Parameters<NextResponse["cookies"]["set"]>[] = [];
  const session = hasSessionCookie(request.cookies) ? await readSession(request, fresh) : null;
  if (fresh.length > 0) headers.set("cookie", request.cookies.toString());

  let response = NextResponse.next({ request: { headers } });
  if (roles && !session) response = NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname)}`, request.url));
  else if (roles && session && !roles.includes(session.user.role)) response = NextResponse.rewrite(new URL("/forbidden", request.url), { status: 403, request: { headers } });
  for (const args of fresh) response.cookies.set(...args);
  response.headers.set("content-security-policy", policy);
  return response;
}

async function readSession(request: NextRequest, fresh: Parameters<NextResponse["cookies"]["set"]>[]) {
  const client = authClient({
    getAll: () => request.cookies.getAll(),
    set: (name, value, options) => { request.cookies.set(name, value); fresh.push([name, value, options]); },
  });
  const { data } = await client.auth.getClaims().catch(() => ({ data: null }));
  return data ? sessionFromClaims(data.claims) : null;
}

const TURNSTILE = "https://challenges.cloudflare.com";
/** `check`: the page /call may also load the check for robots, in a frame of its own. */
function contentPolicy(nonce: string, check: boolean): string {
  const dev = process.env.NODE_ENV !== "production";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${check ? ` ${TURNSTILE}` : ""}${dev ? " 'unsafe-eval'" : ""}`,
    ...(check ? [`frame-src ${TURNSTILE}`] : []),
    "style-src 'self' 'unsafe-inline'", // React writes style attributes, for example bar widths
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export const config = { matcher: ["/((?!api/|_next/|fonts/|photo/|favicon|icon|robots.txt|sitemap.xml|og).*)"] };
