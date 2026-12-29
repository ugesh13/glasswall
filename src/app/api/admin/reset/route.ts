import { route } from "@/lib/api/handler";
import { resetDemo } from "@/lib/services/admin";
import { Reset } from "@/lib/validation/schemas";

export const POST = route({ who: ["admin"], body: Reset, demoOnly: true }, ({ db, session }) => db.asApp((tx) => resetDemo(tx, session.user)));
