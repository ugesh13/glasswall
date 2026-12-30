import { deviceHash } from "@/lib/api/device";
import { LIMITS } from "@/lib/api/limits";
import { route, uuidParam } from "@/lib/api/handler";
import { auditorDeps } from "@/lib/auditor/deps";
import { submitClosure } from "@/lib/services/closures";
import { SubmitClosure } from "@/lib/validation/schemas";

export const maxDuration = 30;

export const POST = route({ who: ["officer", "supervisor"], body: SubmitClosure, limit: LIMITS.closure }, async ({ db, session, params, body, request }) =>
  submitClosure(db, session.user, uuidParam(params), body, await deviceHash(), await auditorDeps(request)),
);
