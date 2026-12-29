import { LIMITS } from "@/lib/api/limits";
import { route, uuidParam } from "@/lib/api/handler";
import { assign } from "@/lib/services/complaints";
import { Assign } from "@/lib/validation/schemas";

export const POST = route({ who: ["officer", "supervisor"], body: Assign, limit: LIMITS.act }, ({ db, session, params, body }) =>
  db.asApp((tx) => assign(tx, session.user, uuidParam(params), body)),
);
