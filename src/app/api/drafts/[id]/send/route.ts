import { route, uuidParam } from "@/lib/api/handler";
import { LIMITS } from "@/lib/api/limits";
import { env } from "@/lib/env";
import { deliver, mailRules } from "@/lib/mail";
import { approveDraft } from "@/lib/services/drafts";

export const POST = route({ who: ["supervisor", "admin"], limit: LIMITS.act }, ({ db, session, params }) =>
  approveDraft(db, session.user, uuidParam(params), env().NEXT_PUBLIC_SITE_URL, (m) => deliver(mailRules(), m)));
