import { route } from "@/lib/api/handler";
import { advanceClock } from "@/lib/services/admin";
import { AdvanceClock } from "@/lib/validation/schemas";

export const POST = route({ who: ["admin"], body: AdvanceClock, demoOnly: true }, ({ db, session, body }) => db.asApp((tx) => advanceClock(tx, session.user, body)));
