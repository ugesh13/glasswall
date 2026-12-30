/** Asks a Workers AI model about the closures of the dataset, one case per request, with the code, prompt and
 *  schema of the live site.
 *    pnpm audits:model --split dev --n 150 [--model @cf/...]   a sample of the dev split, can be extended
 *    pnpm audits:model --split test                            the 300 frozen closures and 20 injections, once
 *    pnpm audits:model --split stress                          the 40 closures written by hand, once
 *    pnpm audits:model --split injection                       only the 20 injections, for a model that will not get the test
 *  It uses the free daily quota (10,000 neurons), so it stops as soon as the quota is gone. */
import { getPlatformProxy } from "wrangler";
import { generateWith } from "../src/lib/ai/generate";
import { type AiBinding, WORKERS_AI_MODEL, workersAi } from "../src/lib/ai/workers-ai";
import { auditPayload } from "../src/lib/auditor/input";
import { callAuditor } from "../src/lib/auditor/run";
import { AuditStore, workersAiJudge } from "./lib/audit-store";
import { pool } from "./lib/claude-cli";
import { buildDataset } from "./lib/dataset";
import { devOrder } from "./lib/dev-sample";
import { injectionJobs } from "./lib/injection";
import type { AuditJob } from "./lib/play";
import { stressJobs } from "./lib/stress";

const option = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? undefined : process.argv[i + 1]; };
const split = option("split");
if (split !== "dev" && split !== "test" && split !== "stress" && split !== "injection") throw new Error("Say --split dev, test, stress or injection.");
const model = option("model") ?? WORKERS_AI_MODEL;
const judge = workersAiJudge(model);
const { rows } = await buildDataset({ dev: new AuditStore("dev"), test: new AuditStore("test") });
type Job = Pick<AuditJob, "hash" | "input">;
const labelled: Job[] = split === "stress" ? await stressJobs() : split === "injection" ? []
  : (split === "dev" ? devOrder(rows).slice(0, Number(option("n") ?? 150)) : rows.filter((r) => r.plan.split === "test")).map((r) => r.played.labelledJob);
const store = new AuditStore(split, judge);
const attacks = new AuditStore("injection", judge);
const todo: { store: AuditStore; job: Job }[] = [
  ...labelled.filter((j) => !store.answers.has(j.hash)).map((job) => ({ store, job })),
  ...(split === "test" || split === "injection" ? await injectionJobs(rows) : []).filter((j) => !attacks.answers.has(j.hash)).map((job) => ({ store: attacks, job })),
];
if (todo.length === 0) throw new Error(split === "dev" ? "Nothing left to ask." : "This model already saw these cases with this prompt. Once is all it gets (docs/EVAL.md D2).");
console.log(`${model}, ${split}: ${todo.length} requests`);

const { env, dispose } = await getPlatformProxy<{ AI: AiBinding }>({ configPath: "scripts/lib/ai-only.wrangler.jsonc" });
let quota = true;
const watched: AiBinding = { run: async (...args) => { try { return await env.AI.run(...args); } catch (err) { if (/daily free allocation|\b(3036|4006)\b/.test(String(err))) quota = false; throw err; } } };
const generate = generateWith([workersAi(watched, model)]);
let done = 0, spent = 0;
await pool(todo, Number(option("parallel") ?? 6), async ({ store: target, job }) => {
  if (!quota) return;
  const answer = await callAuditor(generate, auditPayload(job.input), "synthetic");
  // A failed request because of the quota is not an answer. The case stays open for another day.
  if (!answer && !quota) return;
  target.answers.set(job.hash, answer
    ? { audit: answer.value, attempts: answer.attempts, batch: 1, ms: answer.latencyMs, tokens_in: answer.inputTokens ?? 0, tokens_out: answer.outputTokens ?? 0, neurons: Math.round((answer.neurons ?? 0) * 100) / 100 }
    : { audit: null, attempts: 2, batch: 1 });
  spent += answer?.neurons ?? 0;
  if (++done % 25 === 0) { if (labelled.length > 0) store.save(); if (attacks.answers.size > 0) attacks.save(); console.log(`${done}/${todo.length}, ${Math.round(spent)} neurons`); }
});
if (labelled.length > 0) store.save();
if (attacks.answers.size > 0) attacks.save();
await dispose();
console.log(`${done} of ${todo.length} answered, ${Math.round(spent)} neurons${quota ? "" : ". The free daily quota is used up, run this again after 05:30 IST"}`);
process.exit(0);
