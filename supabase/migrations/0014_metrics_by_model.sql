-- Migration 0014: /metrics can show every model we measured, not only the last run. The newest run counts
-- for each model and split. The older view v_public_metrics stays for the public API.
create view v_public_metric_runs as
select distinct on (model, split) id as run_id, run_at, git_sha, model, prompt_version, dataset_version, split, results
from eval_runs order by model, split, run_at desc;
revoke all on v_public_metric_runs from anon, authenticated;
grant select on v_public_metric_runs to anon, authenticated, glasswall_app;
