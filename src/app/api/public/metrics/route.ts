import { LIMITS } from "@/lib/api/limits";
import { route } from "@/lib/api/handler";
import { latestMetrics } from "@/lib/services/public";

export const GET = route({ who: "anyone", limit: LIMITS.publicRead }, async ({ db }) => ({ run: await db.asAnon((tx) => latestMetrics(tx)) }));
