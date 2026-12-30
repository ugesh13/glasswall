import { ai } from "@/lib/ai";
import { deviceHash } from "@/lib/api/device";
import { route, uuidParam } from "@/lib/api/handler";
import { LIMITS } from "@/lib/api/limits";
import { env } from "@/lib/env";
import { takeTurn } from "@/lib/services/calls";
import { CallTurn } from "@/lib/validation/schemas";

/** One answer of the caller. The id of the call is a random number that only the caller's browser knows. */
export const POST = route({ who: "anyone", body: CallTurn, limit: LIMITS.callTurn }, async ({ db, params, body, take }) => {
  const device = await deviceHash();
  return takeTurn(db, uuidParam(params), body, { generate: ai()?.generate ?? null, secret: env().CRON_SECRET, caller: device, device, countTry: (tx) => take(tx, LIMITS.callCode) });
});
