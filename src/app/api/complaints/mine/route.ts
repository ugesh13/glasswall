import { route } from "@/lib/api/handler";
import { now } from "@/lib/clock";
import { listMine } from "@/lib/services/reads";

export const GET = route({ who: ["citizen"] }, ({ db, session, query }) =>
  db.asUser(session.claims, async (tx) => listMine(tx, await now(tx), { status: query.get("status"), cursor: query.get("cursor") })),
);
