import "server-only";
import { z } from "zod";
import { PROVIDERS } from "./ai/types";

const flag = z.enum(["true", "false"]).default("false").transform((v) => v === "true");
/** An empty setting counts as a missing one. */
const secret = z.string().optional().transform((v) => v || null);
const Env = z
  .object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url(),
  DEMO_MODE: flag,
  /** The shared password of the demo accounts. Only demo mode has any use for it. */
  DEMO_PASSWORD: secret,
  CRON_SECRET: z.string().min(24),
  // Who judges the closures. Without a working provider the fixed checks and saved answers still run, and
  // everything else is "unavailable". It never approves by default.
  AI_PROVIDER: z.enum([...PROVIDERS, "none"]).default("workers-ai"),
  AI_MODEL: secret,
  AI_FALLBACK_PROVIDER: z.enum([...PROVIDERS, "none"]).default("none"),
  /** The model of the fallback. It may be a second model of the same provider. */
  AI_FALLBACK_MODEL: secret,
  GEMINI_API_KEY: secret,
  ANTHROPIC_API_KEY: secret,
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-5-6"),
  AUDIT_DAILY_CAP: z.coerce.number().int().positive().default(500),
  DEMO_FALLBACK_AUDITS: flag,
  /** Puts the demo back to its first state every night at 02:00 IST. Off unless somebody decides otherwise. */
  DEMO_DAILY_RESET: flag,
  /** True only after a native speaker has read docs/hindi-review.md. Until then the pages say that nobody has. */
  VOICE_HI_REVIEWED: flag,
  /** Cloudflare Turnstile on /call. It is on only when both are set (lib/api/turnstile.ts). One alone must not
   *  stop the site, because the two are set in different places and one always comes first. */
  TURNSTILE_SITE_KEY: secret,
  TURNSTILE_SECRET: secret,
  /** The team's own mailbox. While DEMO_MODE is true it is the only address that can ever get mail. */
  TEST_MAIL_TO: z.union([z.email(), z.literal("")]).optional().transform((v) => v || null),
  /** Sender address on our own domain, needed for Cloudflare Email Service. */
  MAIL_FROM: z.union([z.email(), z.literal("")]).optional().transform((v) => v || null),
})
  .refine((e) => !e.DEMO_MODE || (e.DEMO_PASSWORD?.length ?? 0) >= 24, { path: ["DEMO_PASSWORD"], message: "needed while DEMO_MODE is true" });
export type Env = z.infer<typeof Env>;

let cached: Env | null = null;
/** Reads the settings once and stops with the names of the bad ones. Values are never printed. */
export function env(): Env {
  if (cached) return cached;
  const parsed = Env.safeParse(process.env);
  if (!parsed.success) throw new Error(`Bad or missing settings: ${[...new Set(parsed.error.issues.map((i) => i.path.join(".")))].join(", ")}`);
  return (cached = parsed.data);
}
