import { LIMITS } from "@/lib/api/limits";
import { route } from "@/lib/api/handler";
import { fileComplaint, joinComplaint } from "@/lib/services/complaints";
import { FileComplaint } from "@/lib/validation/schemas";

export const POST = route({ who: ["citizen"], body: FileComplaint, limit: LIMITS.fileTry, status: 201 }, ({ db, session, body, take }) =>
  db.asApp(async (tx) => {
    await take(tx, LIMITS.file);
    return body.join ? joinComplaint(tx, session.user, body) : fileComplaint(tx, session.user, body);
  }),
);
