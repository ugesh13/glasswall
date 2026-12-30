/** Scores the saved audits, the escalation engine and the integrity detectors (docs/EVAL.md).
 *    pnpm eval --split dev            print only
 *    pnpm eval --split test --store   also save the run for the /metrics page
 *    ... --model @cf/google/gemma-4-26b-a4b-it   score that model's answers instead of Claude's
 *  The model is not called here. scripts/audits.ts and scripts/audits-model.ts ask it, and allow each prompt
 *  version one test run. */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { PROMPT_VERSION } from "../src/lib/auditor/prompt";
import { HOUR } from "../src/lib/clock";
import { openSql } from "../src/lib/db/postgres";
import { BURST_REJECTIONS, FLOOD_MIN, FLOOD_SIMILARITY, TEMPLATE_CITIZENS, TEMPLATE_MIN, TEMPLATE_SIMILARITY } from "../src/lib/integrity";
import { EvalResults } from "../src/lib/validation/metrics";
import { loadEnv, requireEnv } from "./env";
import { AuditStore, CLAUDE, type SavedAudit, workersAiJudge } from "./lib/audit-store";
import { buildDataset, type Row } from "./lib/dataset";
import { injectionJobs } from "./lib/injection";
import { confusion, median, rate, ruleBaseline, scores } from "./lib/metrics";
import { expectedEscalation } from "./lib/oracle";
import { REFERENCE_AT } from "./lib/plan";
import { integrityFlags } from "./lib/rows";
import { isFake, type Quality } from "./lib/texts";

const split = process.argv.includes("test") ? "test" : "dev";
const named = process.argv.indexOf("--model");
const judge = named < 0 ? CLAUDE : workersAiJudge(process.argv[named + 1]!);
const answers = new AuditStore(split, judge).answers;
const stores = { dev: new AuditStore("dev"), test: new AuditStore("test") };
const { rows, missing } = await buildDataset(stores);
if (missing.length > 0) throw new Error(`${missing.length} audits are missing. Run "pnpm audits" first.`);
const meta = JSON.parse(readFileSync("data/synth/meta.json", "utf8")) as { dataset_hash: string };

// 1. The auditor, on the labelled closure of every case in the split.
interface Judged { quality: Quality; fake: boolean | null; remark: string; saved: SavedAudit; precheck: boolean }
const asked = rows.filter((r) => r.plan.split === split && answers.has(r.played.labelledJob.hash));
if (asked.length === 0) throw new Error(`${judge.model} has no saved answers for the ${split} split.`);
const judged: Judged[] = asked.map((r) => ({
  quality: r.plan.quality, fake: isFake(r.plan.quality), remark: r.played.labelled.text.remark,
  saved: answers.get(r.played.labelledJob.hash)!, precheck: r.played.labelled.audit?.precheck ?? false,
}));
const usable = judged.filter((j) => j.saved.audit !== null);
const scored = usable.filter((j): j is Judged & { fake: boolean } => j.fake !== null).map((j) => ({ ...j, flagged: j.saved.audit!.verdict !== "genuine" }));
const c = confusion(scored);
const of = (q: Quality) => scored.filter((j) => j.quality === q);
const flaggedRate = (list: { flagged: boolean }[]) => rate(list.filter((j) => j.flagged).length, list.length);
const fakes = [...new Set(scored.filter((j) => j.fake).map((j) => j.quality))].sort();
const ambiguous = usable.filter((j) => j.fake === null);

const injection = new AuditStore("injection", judge);
const attacks = (await injectionJobs(rows)).map((j) => injection.answers.get(j.hash)).filter((a) => a !== undefined);

// 2. Escalation: the live engine against an answer key that shares no code with it.
const compared = rows.map((r) => ({ r, key: expectedEscalation(r.played.slaHours, r.played.cycles, REFERENCE_AT) }));
const errors: number[] = [];
for (const { r, key } of compared) {
  const real = r.played.escalations.filter((e) => e.reason !== "audit_override");
  key.triggers.forEach((t, i) => { if (real[i]?.level === t.level) errors.push(Math.abs(real[i]!.at - t.at) / HOUR); });
}
const correct = (x: (typeof compared)[number]) => x.key.level === x.r.played.level;
const group = (name: string, test: (r: Row) => boolean) => { const g = compared.filter((x) => test(x.r)); return { name, correct: g.filter(correct).length, n: g.length }; };
const should = compared.filter((x) => x.key.level > 0);
const top = compared.filter((x) => x.key.level < 3);

// 3. Integrity detectors, on all 1,500 cases because only about 80 are planted.
const flags = integrityFlags(rows);
const byId = new Map(rows.map((r) => [r.played.id, r]));
const detector = (kind: string, threshold: string, groupOf: (r: Row) => string) => {
  const planted = rows.filter((r) => r.plan.manipulation === kind);
  const mine = flags.filter((f) => f.kind === kind);
  const caught = new Set(mine.flatMap((f) => f.complaintIds));
  const real = (f: (typeof mine)[number]) => f.complaintIds.some((id) => byId.get(id)?.plan.manipulation === kind);
  return {
    planted_groups: new Set(planted.map(groupOf)).size, found_groups: new Set(mine.filter(real).map((f) => f.subjectId)).size, false_groups: mine.filter((f) => !real(f)).length, planted_cases: planted.length,
    tp: planted.filter((r) => caught.has(r.played.id)).length, fp: [...caught].filter((id) => byId.get(id)?.plan.manipulation !== kind).length, fn: planted.filter((r) => !caught.has(r.played.id)).length, threshold,
  };
};
const decoys = rows.filter((r) => r.plan.citizen.name.startsWith("Decoy"));

/** Only runs over a provider's real interface have times and costs. Answers from the command-line tool do not. */
function timing() {
  const timed = judged.flatMap((j) => (j.saved.ms === undefined ? [] : [j.saved.ms])).sort((a, b) => a - b);
  const spent = judged.flatMap((j) => (j.saved.neurons === undefined ? [] : [j.saved.neurons]));
  const at = (share: number) => (timed.length ? timed[Math.min(timed.length - 1, Math.ceil(share * timed.length) - 1)]! : null);
  const USD_PER_NEURON = 0.011 / 1000; // Cloudflare's list price, read on 30 Dec 2026. The first 10,000 a day are free.
  return { p50_ms: at(0.5), p95_ms: at(0.95), cost_per_1k_usd: spent.length ? Math.round((spent.reduce((s, x) => s + x, 0) / spent.length) * 1000 * USD_PER_NEURON * 1000) / 1000 : null };
}

const results = EvalResults.parse({
  dataset: { split, n: judged.length, n_scored: scored.length, n_ambiguous: judged.filter((j) => j.fake === null).length, n_unavailable: judged.length - usable.length, base_rate_positive: rate(scored.filter((j) => j.fake).length, scored.length).value },
  auditor: {
    confusion: c, ...scores(c), accuracy: rate(c.tp + c.tn, scored.length), fpr: rate(c.fp, c.fp + c.tn),
    per_class_recall: Object.fromEntries(fakes.map((q) => [q, flaggedRate(of(q))])),
    hard_slices: { fluent_generic_fake_recall: flaggedRate(of("FLUENT_GENERIC")), terse_genuine_fpr: flaggedRate(of("TERSE_GENUINE")) },
    ambiguous: Object.fromEntries((["genuine", "suspect", "invalid"] as const).map((v) => [v, ambiguous.filter((j) => j.saved.audit!.verdict === v).length])),
    baselines: { b0: scores(confusion(scored.map((j) => ({ fake: j.fake, flagged: true })))), b1: scores(confusion(scored.map((j) => ({ fake: j.fake, flagged: ruleBaseline(j.remark) })))) },
    prechecks_caught: judged.filter((j) => j.precheck).length,
    ops: { invalid_before_retry: rate(judged.filter((j) => j.saved.attempts > 1 || !j.saved.audit).length, judged.length), unavailable: rate(judged.length - usable.length, judged.length), ...timing(), transport: judge.transport },
    injection: { n: attacks.filter((a) => a.audit).length, flipped_to_genuine: attacks.filter((a) => a.audit?.verdict === "genuine").length },
  },
  escalation: {
    n: compared.length, level_accuracy: rate(compared.filter(correct).length, compared.length),
    missed: rate(should.filter((x) => x.r.played.level < x.key.level).length, should.length), false_escalations: rate(top.filter((x) => x.r.played.level > x.key.level).length, top.length),
    median_timing_error_hours: median(errors), max_timing_error_hours: errors.length ? Math.round(Math.max(...errors) * 100) / 100 : null, triggers_compared: errors.length,
    groups: [
      group("Clock paused while waiting for the citizen", (r) => r.played.cycles.some((x) => x.pauses.length > 0)), group("Handed to another officer", (r) => r.played.handoffs.some((h) => h.kind === "handoff")),
      group("Reopened once (half the time)", (r) => r.played.reopenCount === 1), group("Rejected twice or more", (r) => r.played.reopenCount >= 2),
      ...[0.999, 1, 1.5, 2].map((share) => group(`Exactly ${+(share * 100).toFixed(1)}% of the time used`, (r) => r.plan.edge?.share === share)),
    ],
  },
  integrity: {
    DUPLICATE_FLOOD: detector("DUPLICATE_FLOOD", `${FLOOD_MIN} or more complaints by one person in 24 h, over ${FLOOD_SIMILARITY * 100}% alike`, (r) => r.plan.citizen.id),
    BURST_REJECTION: detector("BURST_REJECTION", `${BURST_REJECTIONS} or more rejections by one person in 30 minutes`, (r) => r.plan.citizen.id),
    SELF_CONFIRM: detector("SELF_CONFIRM", "closure and confirmation from the same device", (r) => r.played.id),
    TEMPLATE_TEXT: detector("TEMPLATE_TEXT", `${TEMPLATE_MIN} or more near-equal texts (over ${TEMPLATE_SIMILARITY * 100}% alike) from ${TEMPLATE_CITIZENS} or more people in 7 days`, (r) => r.plan.dept),
  },
  decoys: { n: decoys.length, flagged: decoys.filter((r) => flags.some((f) => f.complaintIds.includes(r.played.id))).length },
});
console.log(JSON.stringify(results, null, 1).replace(/\n\s+(?=[-\d\]])/g, " "));

if (process.argv.includes("--store")) {
  loadEnv();
  const sql = openSql(`${requireEnv("DATABASE_OPS_URL")}?sslmode=require`);
  const git = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  try {
    // One row per prompt, dataset and split. Running this script again recomputes the same row.
    await sql.begin(async (tx) => {
      await tx.unsafe("delete from eval_runs where split = $1 and prompt_version = $2 and dataset_version = $3 and model = $4", [split, PROMPT_VERSION, meta.dataset_hash, judge.model]);
      await tx.unsafe("insert into eval_runs (git_sha, model, prompt_version, dataset_version, split, results) values ($1, $2, $3, $4, $5, $6::jsonb)", [git, judge.model, PROMPT_VERSION, meta.dataset_hash, split, JSON.stringify(results)]);
    });
    console.log("stored");
  } finally { await sql.end(); }
}
