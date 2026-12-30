import { timingSafeEqual } from "node:crypto";
import { withDb } from "@/lib/db";
import { env } from "@/lib/env";
import { onTimer } from "@/lib/services/health";

/** Called by the Worker's own timer every 30 minutes (worker/index.ts). */
async function sweep(request: Request): Promise<Response> {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${env().CRON_SECRET}`);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return Response.json({ error: { code: "UNAUTHENTICATED", message: "Not allowed." } }, { status: 401 });
  }
  try {
    const { DEMO_MODE, DEMO_DAILY_RESET } = env();
    const done = await withDb((db) => db.asApp((tx) => onTimer(tx, { dailyReset: DEMO_MODE && DEMO_DAILY_RESET })));
    if (done.warnings.length > 0) console.warn("demo needs a look", { warnings: done.warnings });
    return Response.json(done);
  } catch (err) {
    console.error("sweep failed", err instanceof Error ? err.message.slice(0, 300) : "unknown");
    return Response.json({ error: { code: "INTERNAL", message: "The sweep failed." } }, { status: 500 });
  }
}
export const GET = sweep;
export const POST = sweep;
