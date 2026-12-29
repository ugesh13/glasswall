-- Migration 0004: public read model (docs/Database.md section 5). This is ALL that `anon` can read.
-- The views and functions run with their owner's rights on purpose: that is how the public sees safe
-- columns without any grant on the base tables. Review the column lists, not the advisor warning.

-- One definition of every scoreboard number, used by the table, the date filter and the tests.
create function public_scoreboard(p_from timestamptz default null, p_to timestamptz default null)
returns table (
  code text, department text, filed int, closed int, proven int, awaiting int, closed_unverified int,
  audit_supported int, reopened_open int, still_open int, ever_reopened int, closures_submitted int,
  audit_flagged int, citizen_rejected int, overrides int, sla_breached int, escalated int, sla_failures int,
  median_hours_to_proven numeric
) language sql stable security definer set search_path = public as $$
  with c as (
    select * from complaints
    where is_synthetic and (p_from is null or filed_at >= p_from) and (p_to is null or filed_at < p_to)
  ), cl as (
    select x.complaint_id, count(*) as submitted,
           count(*) filter (where a.verdict in ('suspect','invalid')) as flagged,
           count(o.id) as overrides,
           (array_agg(a.verdict order by x.attempt desc))[1] as last_verdict
    from closures x
    left join closure_audits a on a.closure_id = x.id
    left join audit_overrides o on o.closure_id = x.id
    group by x.complaint_id
  ), v as (
    select complaint_id, count(*) as rejects from citizen_verifications where decision = 'reject' group by complaint_id
  ), b as (
    select distinct complaint_id from escalations where reason = 'sla_breach'
  )
  select d.code, d.name,
    count(c.id)::int,
    count(c.id) filter (where c.closed_at is not null)::int,
    count(c.id) filter (where c.status = 'resolved_confirmed')::int,
    count(c.id) filter (where c.status = 'awaiting_citizen_verification')::int,
    count(c.id) filter (where c.status = 'closed_unverified')::int,
    count(c.id) filter (where c.status = 'closed_unverified' and cl.last_verdict = 'genuine')::int,
    count(c.id) filter (where c.reopen_count > 0 and c.status not in
      ('resolved_confirmed','awaiting_citizen_verification','closed_unverified'))::int,
    count(c.id) filter (where c.reopen_count = 0 and c.status not in
      ('resolved_confirmed','awaiting_citizen_verification','closed_unverified'))::int,
    count(c.id) filter (where c.reopen_count > 0)::int,
    coalesce(sum(cl.submitted), 0)::int,
    coalesce(sum(cl.flagged), 0)::int,
    coalesce(sum(v.rejects), 0)::int,
    coalesce(sum(cl.overrides), 0)::int,
    count(b.complaint_id)::int,
    count(c.id) filter (where c.escalation_level >= 1)::int,
    count(c.id) filter (where c.escalation_level = 3)::int,
    round((percentile_cont(0.5) within group (order by extract(epoch from (c.proven_at - c.filed_at)) / 3600)
      filter (where c.status = 'resolved_confirmed'))::numeric, 1)
  from departments d
  left join c on c.department_id = d.id
  left join cl on cl.complaint_id = c.id
  left join v on v.complaint_id = c.id
  left join b on b.complaint_id = c.id
  group by d.code, d.name
$$;

create view v_public_scoreboard as select * from public_scoreboard(null, null);

create function public_department_weekly(p_code text)
returns table (week_start timestamptz, filed int, closed int, proven int, rejected int)
language sql stable security definer set search_path = public as $$
  select date_trunc('week', c.filed_at), count(*)::int,
    count(*) filter (where c.closed_at is not null)::int,
    count(*) filter (where c.status = 'resolved_confirmed')::int,
    count(*) filter (where exists (select 1 from citizen_verifications v
                                   where v.complaint_id = c.id and v.decision = 'reject'))::int
  from complaints c join departments d on d.id = c.department_id
  where c.is_synthetic and d.code = p_code
  group by 1 order by 1
$$;

-- Individual public rows: no citizen id, no title or text, owner only as a pseudonym.
create view v_public_complaints as
select c.ref_no, d.code as dept_code, d.name as department, cat.name as category, c.zone, c.priority,
       c.status, c.escalation_level, c.reopen_count, c.filed_at, c.closed_at, c.proven_at,
       c.sla_hours, c.sla_started_at, c.paused_at, c.paused_total_seconds, c.sla_stopped_at,
       case when c.escalation_level = 3 then 'Nodal grievance officer' else p.pseudonym end as owner_pseudonym
from complaints c
join departments d on d.id = c.department_id
join categories cat on cat.id = c.category_id
left join profiles p on p.id = c.owner_id
where c.is_synthetic;

-- PUBLIC AUDIT TRAIL (GW-3 objective: "publicly auditable"). Who held the case, for how long.
create view v_public_custody as
select ref_no, holder, kind, held_from, held_until,
       round((extract(epoch from (coalesce(held_until, case_end) - held_from)) / 3600)::numeric, 1) as hours_held
from (
  select c.ref_no, p.pseudonym as holder, h.kind, h.created_at as held_from,
         lead(h.created_at) over w as held_until,          -- null = last holder
         case c.status when 'resolved_confirmed' then c.proven_at
                       when 'closed_unverified' then c.closed_at + interval '7 days'
                       else app_now() end as case_end
  from handoffs h
  join complaints c on c.id = h.complaint_id
  join profiles p on p.id = h.to_officer
  where c.is_synthetic
  window w as (partition by h.complaint_id order by h.created_at, h.id)
) t;

-- What was done, by role. No payload, because payloads can hold free text.
create view v_public_timeline as
select c.ref_no, e.id as seq, e.event_type, e.actor_role,
       case when p.role in ('officer','supervisor') then p.pseudonym end as actor_pseudonym,
       e.created_at
from complaint_events e
join complaints c on c.id = e.complaint_id
left join profiles p on p.id = e.actor_id
where c.is_synthetic;

create view v_public_patterns as
select f.kind, f.scope, d.code as dept_code, d.name as department, f.officer_pseudonym, f.zone,
       f.n, f.stat, f.threshold, f.computed_at
from pattern_flags f left join departments d on d.id = f.department_id;

create view v_public_metrics as
select id as run_id, run_at, git_sha, model, prompt_version, dataset_version, split, results
from eval_runs where split = 'test' order by run_at desc limit 1;

revoke all on function public_scoreboard(timestamptz, timestamptz), public_department_weekly(text) from public;
grant execute on function public_scoreboard(timestamptz, timestamptz), public_department_weekly(text)
  to anon, authenticated, glasswall_app;
revoke all on v_public_scoreboard, v_public_complaints, v_public_custody, v_public_timeline,
  v_public_patterns, v_public_metrics from anon, authenticated;
grant select on v_public_scoreboard, v_public_complaints, v_public_custody, v_public_timeline,
  v_public_patterns, v_public_metrics to anon, authenticated, glasswall_app;
