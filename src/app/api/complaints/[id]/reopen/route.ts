import { LIMITS } from "@/lib/api/limits";
import { route, uuidParam } from "@/lib/api/handler";
import { reopenProven } from "@/lib/services/verify";
import { Reopen } from "@/lib/validation/schemas";

export const POST = route({ who: ["citizen"], body: Reopen, limit: LIMITS.verify }, ({ db, session, params, body }) =>
  db.asApp((tx) => reopenProven(tx, session.user, uuidParam(params), body.reasonCode, body.comment)),
);
