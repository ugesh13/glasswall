/** The only accounts that can sign in. Keys and emails match scripts/lib/reference.ts (a test checks). */
export const PERSONA_KEYS = ["asha", "ravi", "off014", "off021", "sup02", "admin"] as const;
export type PersonaKey = (typeof PERSONA_KEYS)[number];

export interface Persona { key: PersonaKey; email: string; name: string; role: "citizen" | "officer" | "supervisor" | "admin"; does: string }
export const PERSONAS: readonly Persona[] = [
  { key: "asha", email: "asha@glasswall.invalid", name: "Asha", role: "citizen", does: "Files complaints and decides if they are really fixed" },
  { key: "ravi", email: "ravi@glasswall.invalid", name: "Ravi", role: "citizen", does: "A second citizen, who cannot see Asha's cases" },
  { key: "off014", email: "off-014@glasswall.invalid", name: "OFF-014", role: "officer", does: "Works on road and streetlight cases" },
  { key: "off021", email: "off-021@glasswall.invalid", name: "OFF-021", role: "officer", does: "A colleague who can take over a case" },
  { key: "sup02", email: "sup-02@glasswall.invalid", name: "SUP-02", role: "supervisor", does: "Receives escalations and reassigns cases" },
  { key: "admin", email: "admin@glasswall.invalid", name: "Admin", role: "admin", does: "Moves the demo clock and reviews integrity flags" },
];

export const HOME = { citizen: "/citizen", officer: "/officer", supervisor: "/officer", admin: "/admin" } as const;
