-- Migration 0019: a third kind of evaluation run, the closures written by hand to be difficult
-- (docs/EVAL.md D7). It only allows one more value. The code before it ignores such rows.
alter table eval_runs drop constraint eval_runs_split_check;
alter table eval_runs add constraint eval_runs_split_check check (split in ('dev', 'test', 'stress'));
