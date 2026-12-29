import type { Role } from "../state-machine";

const AREAS: { prefix: string; roles: readonly Role[] }[] = [
  { prefix: "/citizen", roles: ["citizen"] },
  { prefix: "/officer", roles: ["officer", "supervisor"] },
  { prefix: "/admin", roles: ["admin"] },
];
const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/** Which roles may open this path, or null when it is public. */
export const rolesFor = (path: string): readonly Role[] | null => AREAS.find((a) => under(path, a.prefix))?.roles ?? null;

/** Where to go after sign-in. Only our own signed-in areas are accepted, so a crafted link cannot
 *  send anybody to another website, and never to an area the chosen person may not open. */
export function safeNext(value: unknown, role: Role): string | null {
  if (typeof value !== "string" || !/^\/[a-z0-9/-]*$/i.test(value) || value.startsWith("//")) return null;
  return rolesFor(value)?.includes(role) ? value : null;
}
