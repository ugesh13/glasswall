import "server-only";
import { ai } from "../ai";
import { env } from "../env";
import type { AuditorDeps } from "../services/closures";
import { callAuditor } from "./run";

export function auditorDeps(): AuditorDeps {
  const e = env();
  const active = ai();
  return { ask: active && ((payload) => callAuditor(active.generate, payload)), model: active?.model ?? "none", useCache: e.DEMO_FALLBACK_AUDITS, dailyCap: e.AUDIT_DAILY_CAP };
}
