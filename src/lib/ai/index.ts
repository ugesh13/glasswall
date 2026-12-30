import "server-only";
import { env } from "../env";
import { anthropic, anthropicClient } from "./anthropic";
import { aiBinding } from "./binding";
import { gemini } from "./gemini";
import { generateWith } from "./generate";
import type { GenerateJson, Provider, ProviderName } from "./types";
import { WORKERS_AI_MODEL, workersAi } from "./workers-ai";

export interface Ai { generate: GenerateJson; model: string; provider: ProviderName }

/** The provider and model named in the settings, and the fallback if there is one. Null when none of them
 *  can work (no binding, no key): the fixed checks and the saved answers still do. */
export function ai(): Ai | null {
  const e = env();
  const build = (name: ProviderName | "none", model: string | null): Provider | null => {
    if (name === "workers-ai") { const binding = aiBinding(); return binding && workersAi(binding, model ?? WORKERS_AI_MODEL); }
    if (name === "anthropic") return e.ANTHROPIC_API_KEY ? anthropic(anthropicClient(e.ANTHROPIC_API_KEY), model ?? e.ANTHROPIC_MODEL) : null;
    // Gemini model names change often, so there is no default to go stale.
    if (name === "gemini") return e.GEMINI_API_KEY && model ? gemini(e.GEMINI_API_KEY, model) : null;
    return null;
  };
  const first = build(e.AI_PROVIDER, e.AI_MODEL);
  const second = build(e.AI_FALLBACK_PROVIDER, e.AI_FALLBACK_MODEL);
  const same = first !== null && second !== null && first.name === second.name && first.model === second.model;
  const usable = [first, same ? null : second].filter((p) => p !== null && p.allowsLive) as Provider[];
  const [active] = usable;
  return active ? { generate: generateWith(usable), model: active.model, provider: active.name } : null;
}
