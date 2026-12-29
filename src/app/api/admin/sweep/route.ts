import { route } from "@/lib/api/handler";
import { runSweep } from "@/lib/services/sweep";

export const POST = route({ who: ["admin"] }, ({ db }) => db.asApp((tx) => runSweep(tx, "everything")));
