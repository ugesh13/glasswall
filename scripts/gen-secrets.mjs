// Creates .env.local once with strong random secrets, then prints ONLY the SCRAM verifiers for the two
// database roles (one-way hashes, used in supabase/bootstrap.sql). Plaintext never leaves this machine.
// usage: node scripts/gen-secrets.mjs <project-ref> <publishable-key> <pooler-host>
import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const FILE = ".env.local";
const rand = (n) => randomBytes(n).toString("base64url");
const [, , ref, key, host] = process.argv;
const dbUrl = (role) => `postgresql://${role}.${ref}:${rand(32)}@${host}:6543/postgres`;

if (!existsSync(FILE)) {
  if (!ref || !key || !host) throw new Error("usage: node scripts/gen-secrets.mjs <project-ref> <publishable-key> <pooler-host>");
  const lines = [
    `NEXT_PUBLIC_SUPABASE_URL=https://${ref}.supabase.co`,
    `NEXT_PUBLIC_SUPABASE_ANON_KEY=${key}`,
    `DATABASE_URL=${dbUrl("glasswall_app")}`,
    `DATABASE_OPS_URL=${dbUrl("glasswall_ops")}`,
    "ANTHROPIC_API_KEY=",
    "ANTHROPIC_MODEL=claude-sonnet-5-6",
    "AUDIT_PROMPT_VERSION=v1",
    "AUDIT_DAILY_CAP=300",
    "DEMO_MODE=true",
    "DEMO_FALLBACK_AUDITS=true",
    `DEMO_PASSWORD=${rand(30)}`,
    `CRON_SECRET=${rand(30)}`,
    "NEXT_PUBLIC_SITE_URL=http://localhost:5173",
  ];
  writeFileSync(FILE, lines.join("\n") + "\n");
}

export function scramVerifier(password, salt = randomBytes(16), iterations = 4096) {
  const salted = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const storedKey = createHash("sha256").update(createHmac("sha256", salted).update("Client Key").digest()).digest("base64");
  const serverKey = createHmac("sha256", salted).update("Server Key").digest("base64");
  return `SCRAM-SHA-256$${iterations}:${salt.toString("base64")}$${storedKey}:${serverKey}`;
}

const env = readFileSync(FILE, "utf8");
for (const name of ["DATABASE_URL", "DATABASE_OPS_URL"]) {
  const url = env.match(new RegExp(`^${name}=(.+)$`, "m"))?.[1]?.trim();
  if (url) console.log(name, scramVerifier(decodeURIComponent(new URL(url).password)));
}
