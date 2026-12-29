import { LIMITS } from "@/lib/api/limits";
import { check, route } from "@/lib/api/handler";
import { scoreboard } from "@/lib/services/public";
import { DateRange } from "@/lib/validation/schemas";

export const GET = route({ who: "anyone", limit: LIMITS.publicRead }, ({ db, query }) => {
  const range = check(DateRange, Object.fromEntries(query));
  return db.asAnon((tx) => scoreboard(tx, range));
});
