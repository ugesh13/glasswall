import "server-only";
import { redirect } from "next/navigation";
import { ApiError, forbidden } from "../api/errors";
import type { Role } from "../state-machine";
import type { Session } from "./claims";
import { getSession } from "./session";

/** For API routes. Whether a case is yours is checked in the services, on the locked row. */
export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new ApiError(401, "UNAUTHENTICATED", "Sign in first.");
  return session;
}

export async function requireRole(...roles: readonly Role[]): Promise<Session> {
  const session = await requireUser();
  if (!roles.includes(session.user.role)) throw forbidden();
  return session;
}

/** For pages: sign in first, and a clear "not for your role" page instead of a redirect loop. */
export async function pageSession(next: string, ...roles: readonly Role[]): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!roles.includes(session.user.role)) redirect(`/forbidden?for=${roles[0]}`);
  return session;
}
