import { route } from "@/lib/api/handler";
import { erasePerson } from "@/lib/services/person";
import { DeleteMe } from "@/lib/validation/schemas";

export const DELETE = route({ who: ["citizen"], body: DeleteMe, status: 204 }, ({ db, session }) => db.asApp((tx) => erasePerson(tx, session.user)));
