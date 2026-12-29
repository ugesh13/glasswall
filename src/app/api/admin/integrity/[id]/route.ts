import { route, uuidParam } from "@/lib/api/handler";
import { LIMITS } from "@/lib/api/limits";
import { decideIntegrity } from "@/lib/services/admin";
import { FlagDecision } from "@/lib/validation/schemas";

export const POST = route({ who: ["admin"], body: FlagDecision, limit: LIMITS.act }, ({ db, session, params, body }) =>
  db.asApp((tx) => decideIntegrity(tx, session.user, uuidParam(params), body.status)),
);
