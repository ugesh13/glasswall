import { route } from "@/lib/api/handler";
import { LIMITS } from "@/lib/api/limits";
import { advanceClock } from "@/lib/services/admin";
import { AdvanceClock } from "@/lib/validation/schemas";

export const POST = route({ who: ["admin"], body: AdvanceClock, limit: LIMITS.act, demoOnly: true }, ({ db, session, body }) => db.asApp((tx) => advanceClock(tx, session.user, body)));
