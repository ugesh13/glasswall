import { route } from "@/lib/api/handler";
import { LIMITS } from "@/lib/api/limits";
import { runSweep } from "@/lib/services/sweep";

export const POST = route({ who: ["admin"], limit: LIMITS.act }, ({ db }) => db.asApp((tx) => runSweep(tx, "everything")));
