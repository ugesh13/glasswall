import "server-only";
import { env } from "cloudflare:workers";
import type { AiBinding } from "./workers-ai";

/** Null when the Worker was started without the `ai` binding of wrangler.jsonc. */
export const aiBinding = (): AiBinding | null => (env as unknown as { AI?: AiBinding }).AI ?? null;
