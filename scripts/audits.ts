/** Asks the auditor about every closure that has no saved answer yet.
 *    pnpm audits                 everything except the labelled test closures, 20 cases per request
 *    pnpm audits --split test    the 300 frozen test closures and 20 injection cases, one per request, once */
import { mkdirSync } from "node:fs";
import { z } from "zod";
import { auditPayload } from "../src/lib/auditor/input";
import { SYSTEM_PROMPT } from "../src/lib/auditor/prompt";
import { type AuditResult, AuditSchema, isConsistent } from "../src/lib/auditor/schema";
import { AUDIT_MODEL, AuditStore } from "./lib/audit-store";
import { askClaude, cliSchema, pool } from "./lib/claude-cli";
import { buildDataset } from "./lib/dataset";
import { injectionJobs } from "./lib/injection";
import type { AuditJob } from "./lib/play";

const testRun = process.argv.includes("test");
const limit = Number(process.argv.find((a) => a.startsWith("--limit="))?.slice(8) ?? Infinity);
const parallel = Number(process.argv.find((a) => a.startsWith("--parallel="))?.slice(11) ?? 6);
mkdirSync("data/synth", { recursive: true });
const stores = { dev: new AuditStore("dev"), test: new AuditStore("test") };
const usable = (value: unknown): AuditResult | null => { const p = AuditSchema.safeParse(value); return p.success && isConsistent(p.data) ? p.data : null; };

/** One case per request, with the same system prompt, schema and effort as the live site. One retry. */
async function single(store: AuditStore, jobs: AuditJob[]): Promise<void> {
  let done = 0;
  await pool(jobs, parallel, async (job) => {
    let audit: AuditResult | null = null;
    let attempts = 0;
    while (!audit && attempts < 2) {
      attempts++;
      audit = usable((await askClaude({ model: AUDIT_MODEL, system: SYSTEM_PROMPT, prompt: JSON.stringify(auditPayload(job.input)), schema: cliSchema(AuditSchema), effort: "low", timeoutMs: 90_000 }))?.output);
    }
    store.answers.set(job.hash, { audit, attempts, batch: 1 });
    if (++done % 10 === 0) { store.save(); console.log(`${store.name}: ${done}/${jobs.length}`); }
  });
  store.save();
}

const Batch = z.object({ results: z.array(z.object({ id: z.number(), ...AuditSchema.shape })) });
const BATCH_NOTE = "\n\nThis request holds a JSON list of separate cases, each with an id. Audit every case on its own, exactly as described above. Never compare cases or let one influence another. Return one result per id, in the same order.";

async function batched(store: AuditStore, jobs: AuditJob[], size = 20): Promise<void> {
  const groups = Array.from({ length: Math.ceil(jobs.length / size) }, (_, i) => jobs.slice(i * size, (i + 1) * size));
  let done = 0;
  await pool(groups, parallel, async (group) => {
    const prompt = JSON.stringify(group.map((j, id) => ({ id, ...auditPayload(j.input) })));
    const answer = await askClaude({ model: AUDIT_MODEL, system: SYSTEM_PROMPT + BATCH_NOTE, prompt, schema: cliSchema(Batch), effort: "low", timeoutMs: 300_000 });
    const parsed = Batch.safeParse(answer?.output);
    let good = 0;
    for (const { id, ...rest } of parsed.success ? parsed.data.results : []) {
      const audit = usable(rest);
      const job = group[id];
      if (audit && job && !store.answers.has(job.hash)) { store.answers.set(job.hash, { audit, attempts: 1, batch: group.length }); good++; }
    }
    store.save();
    console.log(`${++done}/${groups.length} requests, ${good}/${group.length} usable${parsed.success ? "" : ` (${parsed.error.issues[0]?.message})`}`);
  });
}

if (testRun) {
  const { missing, rows } = await buildDataset(stores);
  const labelled = missing.filter((j) => j.labelled && j.plan.split === "test");
  const injection = new AuditStore("injection");
  const attacks = (await injectionJobs(rows)).filter((j) => !injection.answers.has(j.hash));
  if (labelled.length === 0 && attacks.length === 0) throw new Error("This prompt version was already run on the test split. Each version may see it once (docs/EVAL.md D2).");
  console.log(`test split: ${labelled.length} closures and ${attacks.length} injection cases, one request each`);
  await Promise.all([single(stores.test, labelled.slice(0, limit)), single(injection, attacks.slice(0, limit))]);
} else {
  for (let round = 1; round <= 6; round++) {
    const jobs = (await buildDataset(stores)).missing.filter((j) => !(j.labelled && j.plan.split === "test"));
    console.log(`round ${round}: ${jobs.length} closures without an answer`);
    if (jobs.length === 0) break;
    await batched(stores.dev, jobs.slice(0, limit));
    if (limit !== Infinity) break;
  }
}

