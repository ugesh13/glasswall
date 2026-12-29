import { route, check } from "@/lib/api/handler";
import { listIntegrity } from "@/lib/services/admin";
import { FlagFilter } from "@/lib/validation/schemas";

export const GET = route({ who: ["admin"] }, ({ db, query }) => {
  const { status } = check(FlagFilter, Object.fromEntries(query));
  return db.asApp(async (tx) => ({ flags: await listIntegrity(tx, status) }));
});
