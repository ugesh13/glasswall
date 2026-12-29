import { notFound } from "@/lib/api/errors";
import { LIMITS } from "@/lib/api/limits";
import { route } from "@/lib/api/handler";
import { now } from "@/lib/clock";
import { publicCase } from "@/lib/services/public";
import { RefNo } from "@/lib/validation/schemas";

export const GET = route({ who: "anyone", limit: LIMITS.publicRead }, async ({ db, params }) => {
  const ref = RefNo.safeParse(params.ref);
  if (!ref.success) throw notFound();
  const found = await db.asAnon(async (tx) => publicCase(tx, await now(tx), ref.data));
  if (!found) throw notFound();
  return found;
});
