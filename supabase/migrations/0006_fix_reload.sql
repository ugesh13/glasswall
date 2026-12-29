-- Migration 0006: fixes the demo reset. In 0005 the variable "n" clashed with the column
-- pattern_flags.n, so reloading failed with "column reference n is ambiguous".

create or replace function reload_demo_cases() returns int
language plpgsql security definer set search_path = public as $$
declare shift interval; loaded int;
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
  get diagnostics loaded = row_count;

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

  perform setval('complaint_ref_seq', greatest(loaded, 1));
  return loaded;
end $$;
comment on table audit_cache is 'Saved auditor answers. The key hashes the prompt version, the complaint text and the closure text. The clock fields the model also sees (hours, hand-offs, attempt) are left out, because they differ on every run of the same demo case.';
