// Fails if any secret VALUE from .env.local appears in the files that get uploaded.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const SECRET_NAMES = ["DATABASE_URL", "DATABASE_OPS_URL", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "DEMO_PASSWORD", "CRON_SECRET", "TURNSTILE_SECRET"];
const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const secrets = SECRET_NAMES.map((n) => [n, env[n]]).filter(([, v]) => v);
for (const name of ["DATABASE_URL", "DATABASE_OPS_URL"]) if (env[name]) secrets.push([`password in ${name}`, new URL(env[name]).password]);

const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const files = walk("dist").filter((f) => !f.endsWith(".dev.vars")); // local-only file, never uploaded by wrangler
const hits = files.flatMap((f) => {
  const text = readFileSync(f, "utf8");
  return secrets.filter(([, v]) => text.includes(v)).map(([n]) => `${n} in ${f}`);
});
if (hits.length) {
  console.error("SECRET FOUND IN BUILD OUTPUT:\n" + hits.join("\n"));
  process.exit(1);
}
console.log(`bundle check: ${files.length} files, ${secrets.length} secret values, 0 leaks`);
