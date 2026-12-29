import { deviceHash } from "@/lib/api/device";
import { LIMITS } from "@/lib/api/limits";
import { route, uuidParam } from "@/lib/api/handler";
import { verifyClosure } from "@/lib/services/verify";
import { Verify } from "@/lib/validation/schemas";

export const POST = route({ who: ["citizen"], body: Verify, limit: LIMITS.verify }, async ({ db, session, params, body }) => {
  const device = await deviceHash();
  return db.asApp((tx) => verifyClosure(tx, session.user, uuidParam(params), body, device));
});
