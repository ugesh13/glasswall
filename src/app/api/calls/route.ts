import { clientIp, route } from "@/lib/api/handler";
import { LIMITS } from "@/lib/api/limits";
import { assertHuman, turnstileOf } from "@/lib/api/turnstile";
import { env } from "@/lib/env";
import { startCall } from "@/lib/services/calls";
import { StartCall } from "@/lib/validation/schemas";

/** Starts a call from the page /call. No sign-in: a caller has no account. */
export const POST = route({ who: "anyone", body: StartCall, limit: LIMITS.call, status: 201 }, async ({ db, body, request }) => {
  await assertHuman(turnstileOf(env())?.secret ?? null, body.token, clientIp(request));
  return db.asApp((tx) => startCall(tx, "browser", body.lang));
});
