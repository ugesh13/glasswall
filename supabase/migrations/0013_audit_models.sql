-- Migration 0013: saved audits per model, the provider of an audit, and a daily cap that counts only real answers.

-- One closure may be judged by several models. The old key let the first model's answer stand for all of them.
alter table audit_cache drop constraint audit_cache_pkey;
alter table audit_cache add primary key (input_hash, prompt_version, model);
comment on column audit_cache.transport is 'messages-api or claude-code-cli for Claude, workers-ai or gemini for the other providers. claude-code-cli marks the answers prepared before the demo.';

alter table closure_audits add column provider text;
alter table seed.closure_audits add column provider text;
comment on column closure_audits.provider is 'Who ran the model for this audit. Null for the fixed checks and for the prepared demo answers.';

-- A refused request no longer raises the counter, so a token that is given back is really free again.
create or replace function take_token(p_bucket text, p_limit int, p_window_seconds int) returns int
language plpgsql security definer set search_path = public as $$
declare r rate_limits;
begin
  insert into rate_limits (bucket, hits) values (p_bucket, 0) on conflict (bucket) do nothing;
  select * into strict r from rate_limits where bucket = p_bucket for update;
  if r.window_start + make_interval(secs => p_window_seconds) <= now() then
    r.hits := 0;
    r.window_start := now();
  end if;
  if r.hits >= p_limit then
    return greatest(1, ceil(extract(epoch from r.window_start + make_interval(secs => p_window_seconds) - now())))::int;
  end if;
  update rate_limits set hits = r.hits + 1, window_start = r.window_start where bucket = p_bucket;
  return 0;
end $$;

-- Gives one token back while its window is still open.
create function return_token(p_bucket text, p_window_seconds int) returns void
language sql security definer set search_path = public as $$
  update rate_limits set hits = greatest(hits - 1, 0)
  where bucket = p_bucket and window_start + make_interval(secs => p_window_seconds) > now()
$$;
revoke all on function return_token(text, int) from public;
grant execute on function return_token(text, int) to glasswall_app;
