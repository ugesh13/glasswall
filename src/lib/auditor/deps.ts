import "server-only";
import { ai } from "../ai";
import { clientIp } from "../api/handler";
import { networkHash } from "../api/limits";
import { env } from "../env";
import type { AuditorDeps } from "../services/closures";
import { callAuditor } from "./run";

export async function auditorDeps(request: Request): Promise<AuditorDeps> {
  const e = env();
  const active = ai();
  return {
    ask: active && (async (payload) => {
      let spent = false;
      return (await callAuditor(active.generate, payload, "live", () => { spent = true; })) ?? (spent ? "spent" : null);
    }),
    model: active?.model ?? "none", useCache: e.DEMO_FALLBACK_AUDITS, dailyCap: e.AUDIT_DAILY_CAP, network: await networkHash(clientIp(request), e.CRON_SECRET),
  };
}
