import { route } from "@/lib/api/handler";
import { LIMITS } from "@/lib/api/limits";
import { startCall } from "@/lib/services/calls";
import { StartCall } from "@/lib/validation/schemas";

/** The simulator: the same call, with written answers instead of a voice. */
export const POST = route({ who: ["admin"], body: StartCall, limit: LIMITS.act, status: 201, demoOnly: true }, ({ db, body }) => db.asApp((tx) => startCall(tx, "simulator", body.lang)));
