import "server-only";
import { z } from "zod";

const flag = z.enum(["true", "false"]).default("false").transform((v) => v === "true");
const Env = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url(),
  DEMO_MODE: flag,
  DEMO_PASSWORD: z.string().min(24),
  CRON_SECRET: z.string().min(24),
  // Without a key the auditor still runs its fixed checks and saved answers. It never approves by default.
  ANTHROPIC_API_KEY: z.string().optional().transform((v) => v || null),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-5-6"),
  AUDIT_DAILY_CAP: z.coerce.number().int().positive().default(300),
  DEMO_FALLBACK_AUDITS: flag,
});
export type Env = z.infer<typeof Env>;

let cached: Env | null = null;
/** Reads the settings once and stops with the names of the bad ones. Values are never printed. */
export function env(): Env {
  if (cached) return cached;
  const parsed = Env.safeParse(process.env);
  if (!parsed.success) throw new Error(`Bad or missing settings: ${[...new Set(parsed.error.issues.map((i) => i.path.join(".")))].join(", ")}`);
  return (cached = parsed.data);
}
