import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { SYSTEM_PROMPT } from "./prompt";
import { type AuditResult, AuditSchema, isConsistent } from "./schema";

export interface ModelAnswer {
  audit: AuditResult;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
}

/** The only part of the SDK we use, so tests can stand in for the network and nothing else. */
export interface MessagesClient {
  parse(body: Anthropic.MessageCreateParamsNonStreaming): Promise<{
    stop_reason: string | null;
    parsed_output: unknown;
    usage: { input_tokens: number; output_tokens: number };
  }>;
}

export const anthropicClient = (apiKey: string): MessagesClient => {
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: 12_000 });
  return { parse: (body) => client.messages.parse(body as never) as never };
};

/** Asks Claude once, retries once, and returns null for anything short of a complete, consistent
 *  answer. Null is stored as "unavailable": a failed audit never approves a closure. */
export async function callAuditor(client: MessagesClient, model: string, payload: unknown): Promise<ModelAnswer | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const startedAt = performance.now();
    try {
      const res = await client.parse({
        model,
        max_tokens: 4000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: JSON.stringify(payload) }],
        output_config: { format: zodOutputFormat(AuditSchema), effort: "low" },
      });
      const parsed = AuditSchema.safeParse(res.parsed_output);
      if (res.stop_reason === "end_turn" && parsed.success && isConsistent(parsed.data)) {
        return {
          audit: parsed.data,
          latencyMs: Math.round(performance.now() - startedAt),
          inputTokens: res.usage.input_tokens,
          outputTokens: res.usage.output_tokens,
        };
      }
      console.warn("auditor answer rejected", { attempt, stop: res.stop_reason, valid: parsed.success });
    } catch (err) {
      console.error("auditor call failed", { attempt, error: err instanceof Error ? err.name : "unknown" });
      // A wrong key or a malformed request will fail the same way again.
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.BadRequestError) return null;
    }
  }
  return null;
}
