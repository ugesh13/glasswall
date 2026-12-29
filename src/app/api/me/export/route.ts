import { route } from "@/lib/api/handler";
import { exportPerson } from "@/lib/services/person";

export const GET = route({ who: ["citizen"] }, ({ db, session }) => db.asUser(session.claims, (tx) => exportPerson(tx)));
