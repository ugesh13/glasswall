import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { PermanentError, type Provider } from "./types";

/** The only part of the SDK we use, so tests can stand in for the network and nothing else. */
export interface MessagesClient {
  parse(body: Anthropic.MessageCreateParamsNonStreaming, options?: { signal?: AbortSignal }): Promise<{
    stop_reason: string | null;
    parsed_output: unknown;
    usage: { input_tokens: number; output_tokens: number };
  }>;
}

export const anthropicClient = (apiKey: string): MessagesClient => {
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: 12_000 });
  return { parse: (body, options) => client.messages.parse(body as never, options) as never };
};

/** Claude thinks before it answers, and the thinking counts towards max_tokens. */
const ROOM_TO_THINK = 3000;

export const anthropic = (client: MessagesClient, model: string): Provider => ({
  name: "anthropic", model, allowsLive: true,
  async ask({ system, user, zod, maxTokens, signal }) {
    try {
      // No temperature and no forced tool: the current Claude models refuse both (CLAUDE.md).
      const res = await client.parse({
        model, max_tokens: maxTokens + ROOM_TO_THINK, system, messages: [{ role: "user", content: user }],
        output_config: { format: zodOutputFormat(zod), effort: "low" },
      }, { signal });
      return { value: res.parsed_output, complete: res.stop_reason === "end_turn", stop: res.stop_reason ?? "none", inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens };
    } catch (err) {
      // A wrong key or a malformed request will fail the same way again.
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.BadRequestError) throw new PermanentError("anthropic refused the request");
      throw err;
    }
  },
});
