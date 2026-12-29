import { LIMITS } from "@/lib/api/limits";
import { route, uuidParam } from "@/lib/api/handler";
import { requestInfo } from "@/lib/services/complaints";
import { InfoRequest } from "@/lib/validation/schemas";

export const POST = route({ who: ["officer", "supervisor"], body: InfoRequest, limit: LIMITS.act }, ({ db, session, params, body }) =>
  db.asApp((tx) => requestInfo(tx, session.user, uuidParam(params), body.question)),
);
