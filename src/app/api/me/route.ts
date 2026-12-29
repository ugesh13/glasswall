import { route } from "@/lib/api/handler";
import { LIMITS } from "@/lib/api/limits";
import { erasePerson } from "@/lib/services/person";
import { DeleteMe } from "@/lib/validation/schemas";

export const DELETE = route({ who: ["citizen"], body: DeleteMe, limit: LIMITS.act, status: 204 }, ({ db, session }) => db.asApp((tx) => erasePerson(tx, session.user)));
