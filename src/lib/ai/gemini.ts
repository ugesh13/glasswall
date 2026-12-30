import { z } from "zod";
import { PermanentError, type Provider } from "./types";
import { readJson } from "./workers-ai";

const Answer = z.object({
  candidates: z.array(z.object({ finishReason: z.string().optional(), content: z.object({ parts: z.array(z.object({ text: z.string().optional() })).optional() }).optional() })).optional(),
  usageMetadata: z.object({ promptTokenCount: z.number().optional(), candidatesTokenCount: z.number().optional() }).optional(),
});

/** Google's free tier may use what it is sent to improve its products, so this provider only ever gets our
 *  own generated data (`allowsLive: false`). Written from the documentation; not verified, we have no key. */
export const gemini = (apiKey: string, model: string, send: typeof fetch = fetch): Provider => ({
  name: "gemini", model, allowsLive: false,
  async ask({ system, user, schema, maxTokens, signal }) {
    const res = await send(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", signal, headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, maxOutputTokens: maxTokens, temperature: 0 },
      }),
    });
    if ([400, 401, 403, 404, 429].includes(res.status)) throw new PermanentError(`gemini answered ${res.status}`);
    if (!res.ok) throw new Error(`gemini answered ${res.status}`);
    const parsed = Answer.safeParse(await res.json());
    const first = parsed.data?.candidates?.[0];
    return {
      value: readJson(first?.content?.parts?.map((p) => p.text ?? "").join("")), complete: first?.finishReason === "STOP", stop: first?.finishReason ?? "none",
      inputTokens: parsed.data?.usageMetadata?.promptTokenCount ?? null, outputTokens: parsed.data?.usageMetadata?.candidatesTokenCount ?? null,
    };
  },
});
