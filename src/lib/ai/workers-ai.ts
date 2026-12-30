import { z } from "zod";
import { PermanentError, type Provider, SpentError } from "./types";

/** The part of the Cloudflare `AI` binding we use. */
export interface AiBinding { run(model: string, input: Record<string, unknown>): Promise<unknown> }

export const WORKERS_AI_MODEL = "@cf/google/gemma-4-26b-a4b-it";

const Completion = z.object({
  choices: z.array(z.object({ finish_reason: z.string().nullish(), message: z.object({ content: z.string().nullish() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number().nullish(), completion_tokens: z.number().nullish(), neurons: z.number().nullish() }).nullish(),
});

/** Cloudflare's own models. By Cloudflare's terms the text is not kept after the answer and trains nothing. */
export const workersAi = (ai: AiBinding, model: string = WORKERS_AI_MODEL): Provider => ({
  name: "workers-ai", model, allowsLive: true,
  async ask({ system, user, schema, maxTokens }) {
    let raw: unknown;
    // No abort signal: the local stand-in for the binding cannot carry one. generate.ts stops waiting anyway.
    try {
      raw = await ai.run(model, {
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema } },
        max_completion_tokens: maxTokens, temperature: 0,
        // Thinking costs twice the free quota and several times the wait for a short, structured answer.
        ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : { chat_template_kwargs: { enable_thinking: false } }),
      });
    } catch (err) {
      const text = err instanceof Error ? err.message : "";
      if (/daily free allocation|\b(3036|4006)\b/.test(text)) throw new SpentError("the free amount of workers-ai is used up");
      if (/\b(5007|5004)\b/.test(text)) throw new PermanentError("workers-ai refused the request");
      throw err;
    }
    const done = Completion.safeParse(raw);
    if (!done.success) return { value: null, complete: false, stop: "unreadable", inputTokens: null, outputTokens: null };
    const { choices: [choice], usage } = done.data;
    return {
      value: readJson(choice?.message.content), complete: choice?.finish_reason === "stop", stop: choice?.finish_reason ?? "none",
      inputTokens: usage?.prompt_tokens ?? null, outputTokens: usage?.completion_tokens ?? null, ...(usage?.neurons != null && { neurons: usage.neurons }),
    };
  },
});

export function readJson(text: string | null | undefined): unknown {
  try { return JSON.parse(text ?? ""); } catch { return null; }
}
