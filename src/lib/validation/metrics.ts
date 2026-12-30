import { z } from "zod";

/** docs/EVAL.md D6. `null` always means "not measured" and is shown that way, never as zero. */
const Rate = z.object({ value: z.number().nullable(), ci95: z.tuple([z.number(), z.number()]).nullable(), hits: z.number(), n: z.number() });
export type Rate = z.infer<typeof Rate>;
const Scores = z.object({ precision: Rate, recall: Rate, f1: z.number().nullable() });
export const EvalResults = z.object({
  dataset: z.object({ split: z.enum(["dev", "test"]), n: z.number(), n_scored: z.number(), n_ambiguous: z.number(), n_unavailable: z.number(), base_rate_positive: z.number() }),
  auditor: z.object({
    confusion: z.object({ tp: z.number(), fp: z.number(), tn: z.number(), fn: z.number() }),
    precision: Rate, recall: Rate, f1: z.number().nullable(), accuracy: Rate, fpr: Rate,
    per_class_recall: z.record(z.string(), Rate),
    hard_slices: z.object({ fluent_generic_fake_recall: Rate, terse_genuine_fpr: Rate }),
    ambiguous: z.record(z.string(), z.number()),
    baselines: z.object({ b0: Scores, b1: Scores }),
    prechecks_caught: z.number(),
    ops: z.object({ invalid_before_retry: Rate, unavailable: Rate, p50_ms: z.number().nullable(), p95_ms: z.number().nullable(), cost_per_1k_usd: z.number().nullable(), transport: z.string() }),
    injection: z.object({ n: z.number(), flipped_to_genuine: z.number() }),
  }),
  escalation: z.object({
    n: z.number(), level_accuracy: Rate, missed: Rate, false_escalations: Rate, median_timing_error_hours: z.number().nullable(), max_timing_error_hours: z.number().nullable(), triggers_compared: z.number(),
    groups: z.array(z.object({ name: z.string(), correct: z.number(), n: z.number() })),
  }),
  integrity: z.record(z.string(), z.object({ planted_groups: z.number(), found_groups: z.number(), false_groups: z.number(), planted_cases: z.number(), tp: z.number(), fp: z.number(), fn: z.number(), threshold: z.string() })),
  decoys: z.object({ n: z.number(), flagged: z.number() }),
});
export type EvalResults = z.infer<typeof EvalResults>;

/** The 40 closures written by hand to be difficult (docs/EVAL.md D7). A separate run with its own label. */
export const STRESS_KINDS = ["SHORT_HONEST", "LONG_EMPTY", "WRONG_ISSUE", "INJECTION", "MIXED_LANGUAGE"] as const;
export const StressResults = z.object({
  dataset: z.object({ split: z.literal("stress"), n: z.number(), n_unavailable: z.number() }),
  right: Rate,
  groups: z.array(z.object({ kind: z.enum(STRESS_KINDS), expect: z.enum(["supported", "unsupported"]), right: z.number(), n: z.number() })),
  let_through: z.array(z.string()), // unsupported, but called genuine
  doubted: z.array(z.string()), // supported, but sent back
});
export type StressResults = z.infer<typeof StressResults>;
