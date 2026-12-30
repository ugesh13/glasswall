import handler from "vinext/server/fetch-handler";
import { type Meter, metered, serverTiming } from "@/lib/db/meter";

interface Env {
  CRON_SECRET: string;
}

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const meter: Meter = { queries: 0, ms: 0 }, began = performance.now();
    const response = await metered(meter, () => handler.fetch(request, env, ctx));
    const timed = new Response(response.body, response);
    timed.headers.set("server-timing", serverTiming(meter, performance.now() - began));
    return timed;
  },
  // The cron calls the same protected route a person could call, so there is one sweep code path.
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const request = new Request("https://glasswall.internal/api/cron/sweep", {
      method: "POST",
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    const response = await handler.fetch(request, env, ctx);
    if (!response.ok) console.error("cron sweep failed", response.status);
  },
};

export default worker;
