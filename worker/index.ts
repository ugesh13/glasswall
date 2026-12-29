import handler from "vinext/server/fetch-handler";

interface Env {
  CRON_SECRET: string;
}

const worker = {
  fetch: handler.fetch,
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
