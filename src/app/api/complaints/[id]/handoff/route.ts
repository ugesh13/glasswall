import { LIMITS } from "@/lib/api/limits";
import { route, uuidParam } from "@/lib/api/handler";
import { handoff } from "@/lib/services/complaints";
import { Handoff } from "@/lib/validation/schemas";

export const POST = route({ who: ["officer", "supervisor"], body: Handoff, limit: LIMITS.act }, ({ db, session, params, body }) =>
  db.asApp((tx) => handoff(tx, session.user, uuidParam(params), body)),
);
