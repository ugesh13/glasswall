import { LIMITS } from "@/lib/api/limits";
import { route, uuidParam } from "@/lib/api/handler";
import { overrideAudit } from "@/lib/services/closures";
import { Override } from "@/lib/validation/schemas";

export const POST = route({ who: ["officer", "supervisor"], body: Override, limit: LIMITS.act }, ({ db, session, params, body }) =>
  db.asApp((tx) => overrideAudit(tx, session.user, uuidParam(params), body.justification)),
);
