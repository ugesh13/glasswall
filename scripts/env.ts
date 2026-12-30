import { existsSync, readFileSync } from "node:fs";

/** Loads .env.local into process.env for command-line scripts. Existing variables win. */
export function loadEnv(file = ".env.local"): void {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (m?.[1] && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set. Copy .env.example to .env.local and fill it in.`);
  return v;
}

/** The address of the maintenance role. Scripts that write may only touch a project we named: our own, or yours in DEV_PROJECT_REF. */
export function devDatabase(): string {
  const url = requireEnv("DATABASE_OPS_URL");
  const ref = process.env.DEV_PROJECT_REF || "ycpyejsqsevbmltipdza";
  if (!/^[a-z0-9]{20}$/.test(ref)) throw new Error("DEV_PROJECT_REF must be the 20 letters at the start of your Supabase project URL.");
  if (!url.includes(ref)) throw new Error(`DATABASE_OPS_URL does not point at the project ${ref}. If you use a project of your own, put its ref into DEV_PROJECT_REF.`);
  return `${url}?sslmode=require`;
}
