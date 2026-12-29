/** Runs one structured request through the signed-in Claude Code CLI. Used offline only, to write the
 *  synthetic texts and to audit the dataset. The website itself calls the Messages API (auditor/run.ts). */
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { z } from "zod";

const Envelope = z.object({
  is_error: z.boolean(),
  structured_output: z.unknown().optional(),
  duration_api_ms: z.number().optional(),
  usage: z.object({ input_tokens: z.number(), output_tokens: z.number() }).loose().optional(),
});
/** The CLI validates schemas as draft-7 and refuses the draft 2020-12 "$schema" line zod writes by default. */
export function cliSchema(schema: z.ZodType): unknown {
  const { $schema: _dialect, ...body } = z.toJSONSchema(schema, { target: "draft-7" }) as Record<string, unknown>;
  return body;
}

export interface CliAnswer { output: unknown; apiMs: number | null; outputTokens: number | null }

export function askClaude(o: { model: string; system: string; prompt: string; schema: unknown; effort?: string; timeoutMs?: number }): Promise<CliAnswer | null> {
  const args = ["-p", "--model", o.model, "--system-prompt", o.system, "--json-schema", JSON.stringify(o.schema), "--output-format", "json", "--tools", "",
    "--setting-sources", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence", "--effort", o.effort ?? "low"];
  return new Promise((resolve) => {
    const child = spawn("claude", args, { cwd: tmpdir(), stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let out = "";
    let err = "";
    const timer = setTimeout(() => child.kill(), o.timeoutMs ?? 240_000);
    child.stdout.on("data", (d: Buffer) => (out += d.toString("utf8")));
    child.stderr.on("data", (d: Buffer) => (err += d.toString("utf8")));
    child.on("error", (e) => { clearTimeout(timer); console.error("claude CLI:", e.message); resolve(null); });
    child.on("close", () => {
      clearTimeout(timer);
      try {
        const env = Envelope.parse(JSON.parse(out));
        if (env.is_error || env.structured_output === undefined) throw new Error("no structured output");
        resolve({ output: env.structured_output, apiMs: env.duration_api_ms ?? null, outputTokens: env.usage?.output_tokens ?? null });
      } catch (e) {
        console.error("claude CLI answer unusable:", (e as Error).message, (err || out).slice(0, 200));
        resolve(null);
      }
    });
    child.stdin.end(o.prompt);
  });
}

/** Runs jobs with a fixed number in flight. */
export async function pool<T>(items: readonly T[], size: number, work: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      await work(items[i] as T, i);
    }
  }));
}
