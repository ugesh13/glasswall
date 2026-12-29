import { route, uuidParam } from "@/lib/api/handler";
import { decideIntegrity } from "@/lib/services/admin";
import { FlagDecision } from "@/lib/validation/schemas";

export const POST = route({ who: ["admin"], body: FlagDecision }, ({ db, session, params, body }) =>
  db.asApp((tx) => decideIntegrity(tx, session.user, uuidParam(params), body.status)),
);
