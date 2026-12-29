import { route } from "@/lib/api/handler";
import { LIMITS } from "@/lib/api/limits";
import { resetDemo } from "@/lib/services/admin";
import { Reset } from "@/lib/validation/schemas";

export const POST = route({ who: ["admin"], body: Reset, limit: LIMITS.act, demoOnly: true }, ({ db, session }) => db.asApp((tx) => resetDemo(tx, session.user)));
