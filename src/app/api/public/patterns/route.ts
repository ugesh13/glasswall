import { LIMITS } from "@/lib/api/limits";
import { route } from "@/lib/api/handler";
import { patterns } from "@/lib/services/public";

export const GET = route({ who: "anyone", limit: LIMITS.publicRead }, async ({ db }) => ({ flags: await db.asAnon((tx) => patterns(tx)) }));
