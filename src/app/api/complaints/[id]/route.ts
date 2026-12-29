import { notFound } from "@/lib/api/errors";
import { route, uuidParam } from "@/lib/api/handler";
import { now } from "@/lib/clock";
import { getCase } from "@/lib/services/reads";

/** Row Level Security decides who may see the case. Everyone else gets the same 404 as for an unknown id. */
export const GET = route({ who: ["citizen", "officer", "supervisor", "admin"] }, async ({ db, session, params }) => {
  const id = uuidParam(params);
  const found = await db.asUser(session.claims, async (tx) => getCase(tx, await now(tx), id));
  if (!found) throw notFound();
  return { complaint: found };
});
