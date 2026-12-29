-- Migration 0005: rate limits, case numbers, and the demo reset.

-- Atomic fixed-window counter. Returns 0 when allowed, otherwise seconds until the window ends.
create function take_token(p_bucket text, p_limit int, p_window_seconds int) returns int
language plpgsql security definer set search_path = public as $$
declare r rate_limits;
begin
  insert into rate_limits as rl (bucket) values (p_bucket)
  on conflict (bucket) do update set
    hits = case when rl.window_start + make_interval(secs => p_window_seconds) <= now() then 1 else rl.hits + 1 end,
    window_start = case when rl.window_start + make_interval(secs => p_window_seconds) <= now() then now() else rl.window_start end
  returning * into r;
  if r.hits <= p_limit then return 0; end if;
  return greatest(1, ceil(extract(epoch from r.window_start + make_interval(secs => p_window_seconds) - now())))::int;
end $$;
revoke all on function take_token(text, int, int) from public;
grant execute on function take_token(text, int, int) to glasswall_app;

create function next_ref_no(p_department uuid) returns text
language sql volatile security definer set search_path = public as $$
  select 'GW/' || to_char(app_now(), 'YYYY') || '/' || d.code || '/' || lpad(nextval('complaint_ref_seq')::text, 6, '0')
  from departments d where d.id = p_department
$$;
revoke all on function next_ref_no(uuid) from public;
grant execute on function next_ref_no(uuid) to glasswall_app;

-- Snapshot of the generated cases. The reset copies it back into the live tables, shifting every
-- time so that the snapshot's reference moment becomes "now".
create table seed.meta (id int primary key default 1 check (id = 1), reference_at timestamptz not null, dataset_version text not null);
create table seed.complaints as table public.complaints with no data;
create table seed.handoffs as table public.handoffs with no data;
create table seed.closures as table public.closures with no data;
create table seed.closure_audits as table public.closure_audits with no data;
create table seed.audit_overrides as table public.audit_overrides with no data;
create table seed.citizen_verifications as table public.citizen_verifications with no data;
create table seed.escalations as table public.escalations with no data;
create table seed.integrity_flags as table public.integrity_flags with no data;
create table seed.pattern_flags as table public.pattern_flags with no data;
create table seed.synthetic_truth as table public.synthetic_truth with no data;
create table seed.complaint_events as select complaint_id, event_type, actor_id, actor_role, payload, created_at
  from public.complaint_events with no data;

create function reload_demo_cases() returns int
language plpgsql security definer set search_path = public as $$
declare shift interval; n int;
begin
  if not (select demo_mode from app_settings where id = 1) then
    raise exception 'demo mode is off';
  end if;
  update app_settings set clock_offset_seconds = 0 where id = 1;
  select now() - reference_at into strict shift from seed.meta where id = 1;
  perform reset_demo_cases();

  -- Proven cases go in open; they only become proven after their citizen confirm exists (trigger).
  insert into complaints (id, ref_no, citizen_id, department_id, category_id, title, description, zone, priority, status,
      owner_id, escalation_level, filed_at, sla_hours, sla_started_at, paused_at, paused_total_seconds, sla_stopped_at,
      reopen_count, closed_at, proven_at, is_synthetic, source, updated_at)
  select id, ref_no, citizen_id, department_id, category_id, title, description, zone, priority,
      case when status = 'resolved_confirmed' then 'awaiting_citizen_verification' else status end,
      owner_id, escalation_level, filed_at + shift, sla_hours, sla_started_at + shift, paused_at + shift,
      paused_total_seconds, sla_stopped_at + shift, reopen_count, closed_at + shift, null, true, 'generator', updated_at + shift
  from seed.complaints;
  get diagnostics n = row_count;

  insert into handoffs (id, complaint_id, from_officer, to_officer, kind, reason, created_at)
  select id, complaint_id, from_officer, to_officer, kind, reason, created_at + shift from seed.handoffs;
  insert into closures (id, complaint_id, officer_id, remark, evidence_type, evidence_note, attempt, remark_key, device_hash, submitted_at)
  select id, complaint_id, officer_id, remark, evidence_type, evidence_note, attempt, remark_key, device_hash, submitted_at + shift from seed.closures;
  insert into closure_audits (id, closure_id, verdict, score, reason_codes, rationale, model, prompt_version, input_hash, from_cache, latency_ms, input_tokens, output_tokens, raw_json, created_at)
  select id, closure_id, verdict, score, reason_codes, rationale, model, prompt_version, input_hash, from_cache, latency_ms, input_tokens, output_tokens, raw_json, created_at + shift from seed.closure_audits;
  insert into audit_overrides (id, closure_id, officer_id, justification, created_at)
  select id, closure_id, officer_id, justification, created_at + shift from seed.audit_overrides;
  insert into citizen_verifications (id, complaint_id, closure_id, citizen_id, decision, reason_code, comment, device_hash, created_at)
  select id, complaint_id, closure_id, citizen_id, decision, reason_code, comment, device_hash, created_at + shift from seed.citizen_verifications;
  insert into escalations (id, complaint_id, level, reason, cycle, from_owner, to_owner, triggered_at, acknowledged_at, notice)
  select id, complaint_id, level, reason, cycle, from_owner, to_owner, triggered_at + shift, acknowledged_at + shift, notice from seed.escalations;
  insert into complaint_events (complaint_id, event_type, actor_id, actor_role, payload, created_at)
  select complaint_id, event_type, actor_id, actor_role, payload, created_at + shift from seed.complaint_events order by created_at;
  insert into synthetic_truth select * from seed.synthetic_truth;
  insert into integrity_flags (id, kind, subject_type, subject_id, score, details, status, created_at)
  select id, kind, subject_type, subject_id, score, details, status, created_at + shift from seed.integrity_flags;
  insert into pattern_flags (id, kind, scope, department_id, officer_pseudonym, zone, n, stat, threshold, computed_at)
  select id, kind, scope, department_id, officer_pseudonym, zone, n, stat, threshold, now() from seed.pattern_flags;

  update complaints c set status = 'resolved_confirmed', proven_at = s.proven_at + shift
  from seed.complaints s where s.id = c.id and s.status = 'resolved_confirmed';

  perform setval('complaint_ref_seq', greatest(n, 1));
  return n;
end $$;
revoke all on function reload_demo_cases() from public;
grant execute on function reload_demo_cases() to glasswall_app;
