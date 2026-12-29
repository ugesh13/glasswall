import "server-only";
import { env } from "../env";
import type { AuditorDeps } from "../services/closures";
import { anthropicClient, callAuditor } from "./run";

export function auditorDeps(): AuditorDeps {
  const e = env();
  const client = e.ANTHROPIC_API_KEY ? anthropicClient(e.ANTHROPIC_API_KEY) : null;
  return { ask: client && ((payload) => callAuditor(client, e.ANTHROPIC_MODEL, payload)), model: e.ANTHROPIC_MODEL, useCache: e.DEMO_FALLBACK_AUDITS, dailyCap: e.AUDIT_DAILY_CAP };
}
