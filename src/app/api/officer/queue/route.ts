import { route } from "@/lib/api/handler";
import { loadQueue } from "@/lib/services/queue";

export const GET = route({ who: ["officer", "supervisor"] }, ({ db, session, query }) => loadQueue(db, session, query.get("tab"), query.get("cursor")));
