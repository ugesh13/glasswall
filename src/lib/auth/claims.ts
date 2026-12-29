import { z } from "zod";
import type { Claims } from "../db/types";
import type { SessionUser } from "../services/case-row";
import { PERSONAS, type Persona } from "./personas";

export interface Session { user: SessionUser; persona: Persona | null; claims: Claims }

/** The role comes from app_metadata only. A person can edit their own user_metadata, so it is never read. */
const Token = z.object({
  sub: z.uuid(),
  email: z.string().optional(),
  app_metadata: z.object({ role: z.enum(["citizen", "officer", "supervisor", "admin"]), department_id: z.uuid().nullish() }),
});

export function sessionFromClaims(raw: unknown): Session | null {
  const parsed = Token.safeParse(raw);
  if (!parsed.success) return null;
  const { sub, email, app_metadata: { role, department_id } } = parsed.data;
  const departmentId = department_id ?? null;
  if ((role === "officer" || role === "supervisor") && !departmentId) return null;
  return {
    user: { id: sub, role, departmentId },
    persona: PERSONAS.find((p) => p.email === email) ?? null,
    claims: { sub, role: "authenticated", app_metadata: { role, department_id: departmentId } },
  };
}
