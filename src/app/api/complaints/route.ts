import { LIMITS } from "@/lib/api/limits";
import { route } from "@/lib/api/handler";
import { fileComplaint } from "@/lib/services/complaints";
import { FileComplaint } from "@/lib/validation/schemas";

export const POST = route({ who: ["citizen"], body: FileComplaint, limit: LIMITS.fileTry, status: 201 }, ({ db, session, body, take }) =>
  db.asApp(async (tx) => {
    await take(tx, LIMITS.file);
    return fileComplaint(tx, session.user, body);
  }),
);
