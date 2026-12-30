import type { z } from "zod";

export const PROVIDERS = ["workers-ai", "gemini", "anthropic"] as const;
export type ProviderName = (typeof PROVIDERS)[number];

/** What the text is. "live" may hold words typed by a visitor. "synthetic" is only ever our generated data,
 *  and is the only kind that may go to a provider that keeps or learns from what it is sent. */
export type Origin = "live" | "synthetic";

export type JsonSchema = Record<string, unknown>;
export interface Prompt { system: string; user: string; schema: JsonSchema; zod: z.ZodType; maxTokens: number; signal: AbortSignal }

/** One answer from the network. `complete` is false when the model stopped for any reason other than being done. */
export interface Reply { value: unknown; complete: boolean; stop: string; inputTokens: number | null; outputTokens: number | null; neurons?: number }

export interface Provider {
  name: ProviderName;
  model: string;
  /** False for a provider that may only ever see our own generated data. */
  allowsLive: boolean;
  ask(prompt: Prompt): Promise<Reply>;
}

/** Trying again would give the same error: a wrong key, a refused request, or the day's free quota is used up. */
export class PermanentError extends Error { override name = "PermanentError"; }
/** The provider's free amount for today is used up. Another model of the same provider cannot help either. */
export class SpentError extends PermanentError { override name = "SpentError"; }

export interface Answer<T> { value: T; model: string; provider: ProviderName; inputTokens: number | null; outputTokens: number | null; latencyMs: number; neurons: number | null; attempts: number }
export interface JsonRequest<T> {
  /** Named in logs, never shown to the model. */
  task: string;
  system: string;
  /** Sent as JSON in the user turn, so text inside it stays data. */
  input: unknown;
  schema: z.ZodType<T>;
  /** A rule the schema cannot express. A valid answer that breaks it counts as no answer. */
  accept?: (value: T) => boolean;
  origin?: Origin;
  /** Called when there is no answer because a provider's free amount for today is used up. */
  onSpent?: () => void;
  maxTokens?: number;
  timeoutMs?: number;
}
export type GenerateJson = <T>(request: JsonRequest<T>) => Promise<Answer<T> | null>;
