import { LIMITS } from "@/lib/api/limits";
import { route, uuidParam } from "@/lib/api/handler";
import { acknowledge } from "@/lib/services/complaints";

export const POST = route({ who: ["supervisor"], limit: LIMITS.act }, ({ db, session, params }) =>
  db.asApp((tx) => acknowledge(tx, session.user, uuidParam(params))),
);
