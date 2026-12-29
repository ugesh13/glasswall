import { LIMITS } from "@/lib/api/limits";
import { route } from "@/lib/api/handler";
import { fileComplaint } from "@/lib/services/complaints";
import { FileComplaint } from "@/lib/validation/schemas";

export const POST = route({ who: ["citizen"], body: FileComplaint, limit: LIMITS.file, status: 201 }, ({ db, session, body }) =>
  db.asApp((tx) => fileComplaint(tx, session.user, body)),
);
