import { z } from "zod";
import { type Answer, type GenerateJson, type JsonRequest, type JsonSchema, PermanentError, type Provider, type ProviderName, SpentError } from "./types";

/** The schema as the providers want it: plain JSON Schema, without the marker of the dialect. */
export function jsonSchema(schema: z.ZodType): JsonSchema {
  const { $schema: _dialect, ...rest } = z.toJSONSchema(schema, { target: "draft-7" }) as JsonSchema;
  return rest;
}

/** Asks each provider in turn: the first one twice, a fallback once. When the first one is too slow and a
 *  fallback exists, the fallback gets the second try, so that nobody waits three times. Returns null for anything
 *  short of a complete answer that passes the schema and the extra rule. Null means "unavailable", never "yes". */
export const generateWith = (providers: readonly Provider[]): GenerateJson => async <T>(request: JsonRequest<T>): Promise<Answer<T> | null> => {
  const { task, system, input, schema, accept = () => true, origin = "live", maxTokens = 1000, timeoutMs = 11_000 } = request;
  const prompt = { system, user: JSON.stringify(input), schema: jsonSchema(schema), zod: schema, maxTokens };
  let attempts = 0;
  const spent = new Set<ProviderName>();
  for (const [place, provider] of providers.entries()) {
    if (origin === "live" && !provider.allowsLive) {
      console.warn("ai provider skipped", { task, provider: provider.name, reason: "synthetic data only" });
      continue;
    }
    if (spent.has(provider.name)) continue;
    for (let round = 0; round < (place === 0 ? 2 : 1); round++) {
      attempts++;
      const startedAt = performance.now();
      try {
        const reply = await withDeadline(timeoutMs, (signal) => provider.ask({ ...prompt, signal }));
        const parsed = schema.safeParse(reply.value);
        if (reply.complete && parsed.success && accept(parsed.data)) {
          return {
            value: parsed.data, model: provider.model, provider: provider.name, inputTokens: reply.inputTokens, outputTokens: reply.outputTokens,
            latencyMs: Math.round(performance.now() - startedAt), neurons: reply.neurons ?? null, attempts,
          };
        }
        // Only the shape of the problem is logged. The case text and the answer never are.
        console.warn("ai answer rejected", { task, provider: provider.name, attempts, stop: reply.stop, valid: parsed.success });
      } catch (err) {
        console.error("ai call failed", { task, provider: provider.name, attempts, error: err instanceof Error ? err.name : "unknown" });
        if (err instanceof SpentError) spent.add(provider.name);
        if (err instanceof PermanentError || (err instanceof Error && err.name === "TimeoutError" && place < providers.length - 1)) break;
      }
    }
  }
  if (spent.size > 0) request.onSpent?.();
  return null;
};

/** Stops waiting even when a provider ignores the signal. */
async function withDeadline<T>(ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { const e = new Error("no answer in time"); e.name = "TimeoutError"; reject(e); controller.abort(); }, ms);
  });
  try { return await Promise.race([work(controller.signal), late]); } finally { clearTimeout(timer); }
}
