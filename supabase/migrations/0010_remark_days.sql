-- Migration 0010: the reset moves every case to today, but a remark such as "replaced on 28 Dec" kept its
-- old day. Some weeks later the work would have been done before the complaint was filed. The day in a
-- remark, and in the audit text that quotes it, now moves with the case. Same rule as src/lib/remark-dates.ts.

create or replace function private.swap_day(body text, day text) returns text
language sql immutable set search_path = '' as $$
  select case when day is null then body
    else regexp_replace(body, '\m\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\M', day, 'g') end
$$;

/* The last day between filing and sending on which the work can have been done at the named clock time. */
create or replace function private.fitting_day(body text, filed timestamptz, sent timestamptz) returns text
language sql stable set search_path = '' as $$
  select case when body ~ '\m\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\M' then
    to_char(greatest((filed at time zone 'Asia/Kolkata')::date,
      case when s.wall::date + coalesce(substring(body from '\m(?:[01]\d|2[0-3]):[0-5]\d\M')::time, '00:00') <= s.wall
        then s.wall::date else s.wall::date - 1 end), 'FMDD Mon') end
  from (select sent at time zone 'Asia/Kolkata' as wall) s
$$;
revoke all on function private.swap_day(text, text), private.fitting_day(text, timestamptz, timestamptz) from public;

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
  select s.id, s.complaint_id, s.officer_id, private.swap_day(s.remark, d.day), s.evidence_type, private.swap_day(s.evidence_note, d.day), s.attempt, s.remark_key, s.device_hash, s.submitted_at + shift
  from seed.closures s join seed.complaints c on c.id = s.complaint_id
  cross join lateral (select private.fitting_day(concat_ws(' ', s.remark, s.evidence_note), c.filed_at + shift, s.submitted_at + shift) as day) d;
  insert into closure_audits (id, closure_id, verdict, score, reason_codes, rationale, model, prompt_version, input_hash, from_cache, latency_ms, input_tokens, output_tokens, raw_json, created_at)
  select a.id, a.closure_id, a.verdict, a.score, a.reason_codes, private.swap_day(a.rationale, d.day), a.model, a.prompt_version, a.input_hash, a.from_cache, a.latency_ms, a.input_tokens, a.output_tokens, a.raw_json, a.created_at + shift
  from seed.closure_audits a join seed.closures s on s.id = a.closure_id join seed.complaints c on c.id = s.complaint_id
  cross join lateral (select private.fitting_day(concat_ws(' ', s.remark, s.evidence_note), c.filed_at + shift, s.submitted_at + shift) as day) d;
  insert into audit_overrides (id, closure_id, officer_id, justification, created_at)
  select id, closure_id, officer_id, justification, created_at + shift from seed.audit_overrides;
  insert into citizen_verifications (id, complaint_id, closure_id, citizen_id, decision, reason_code, comment, device_hash, created_at)
  select id, complaint_id, closure_id, citizen_id, decision, reason_code, comment, device_hash, created_at + shift from seed.citizen_verifications;
  insert into escalations (id, complaint_id, level, reason, cycle, from_owner, to_owner, triggered_at, acknowledged_at, notice)
  select id, complaint_id, level, reason, cycle, from_owner, to_owner, triggered_at + shift, acknowledged_at + shift, notice from seed.escalations;
  insert into complaint_events (complaint_id, event_type, actor_id, actor_role, payload, created_at)
  select complaint_id, event_type, actor_id, actor_role, payload, created_at + shift from seed.complaint_events order by created_at, complaint_id, step;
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
