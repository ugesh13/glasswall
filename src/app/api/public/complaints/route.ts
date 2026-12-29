import { LIMITS } from "@/lib/api/limits";
import { check, route } from "@/lib/api/handler";
import { now } from "@/lib/clock";
import { publicComplaints } from "@/lib/services/public";
import { parseCursor } from "@/lib/services/reads";
import { PublicFilter } from "@/lib/validation/schemas";

const PAGE = 20;
export const GET = route({ who: "anyone", limit: LIMITS.publicRead }, ({ db, query }) => {
  const { dept, status, cursor } = check(PublicFilter, Object.fromEntries(query));
  const offset = parseCursor(cursor);
  return db.asAnon(async (tx) => {
    const rows = await publicComplaints(tx, await now(tx), { dept, status, offset, limit: PAGE + 1 });
    return { items: rows.slice(0, PAGE), nextCursor: rows.length > PAGE ? String(offset + PAGE) : null };
  });
});
