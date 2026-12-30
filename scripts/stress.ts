/** Scores the saved answers to the 40 closures written by hand (docs/EVAL.md D7). It never asks a model.
 *    pnpm stress --model @cf/...            print
 *    pnpm stress --model @cf/... --store    also save the run for the /metrics page */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PROMPT_VERSION } from "../src/lib/auditor/prompt";
import { WORKERS_AI_MODEL } from "../src/lib/ai/workers-ai";
import { openSql } from "../src/lib/db/postgres";
import { devDatabase, loadEnv } from "./env";
import { AuditStore, workersAiJudge } from "./lib/audit-store";
import { scoreStress, stressJobs } from "./lib/stress";

const named = process.argv.indexOf("--model");
const model = named < 0 ? WORKERS_AI_MODEL : process.argv[named + 1]!;
const { answers } = new AuditStore("stress", workersAiJudge(model));
const jobs = await stressJobs();
const judged = jobs.flatMap((j) => { const saved = answers.get(j.hash); return saved ? [{ case: j.case, saved }] : []; });
if (judged.length < jobs.length) throw new Error(`${jobs.length - judged.length} of ${jobs.length} answers are missing. Run "pnpm audits:model --split stress --model ${model}" first.`);
const results = scoreStress(judged);
for (const { case: c, saved } of judged) {
  const wrong = results.let_through.includes(c.id) || results.doubted.includes(c.id);
  console.log(`${wrong ? "WRONG" : "  ok "} ${c.id} ${c.kind.padEnd(14)} expected ${c.expect.padEnd(11)} said ${saved.audit ? `${saved.audit.verdict} ${saved.audit.score}` : "nothing"}${wrong ? `  | ${c.remark.slice(0, 90)} | ${saved.audit?.rationale}` : ""}`);
}
console.log(JSON.stringify(results));

if (process.argv.includes("--store")) {
  loadEnv();
  const sql = openSql(devDatabase());
  const git = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const dataset = createHash("sha256").update(readFileSync("data/stress/cases.json", "utf8").replaceAll("\r\n", "\n")).digest("hex");
  try {
    await sql.begin(async (tx) => {
      await tx.unsafe("delete from eval_runs where split = 'stress' and prompt_version = $1 and dataset_version = $2 and model = $3", [PROMPT_VERSION, dataset, model]);
      await tx.unsafe("insert into eval_runs (git_sha, model, prompt_version, dataset_version, split, results) values ($1, $2, $3, $4, 'stress', $5::jsonb)", [git, model, PROMPT_VERSION, dataset, JSON.stringify(results)]);
    });
    console.log("stored");
  } finally { await sql.end(); }
}
