-- Migration 0018: the site can say when the deadline check last ran, a demo reset no longer fails when a
-- visitor acts at the same moment, and the weeks of the chart are Indian weeks.

-- Set by every full check (src/lib/services/sweep.ts). The row also serves as the lock that keeps two full
-- checks, a clock move and a reset apart: each of them changes this row first.
alter table app_settings add column last_sweep_at timestamptz;
grant update (last_sweep_at) on app_settings to glasswall_app;

-- A visitor's action locks its case first and writes the timeline second. The reset did it the other way round,
-- so the two could wait for each other until Postgres stopped one ("deadlock detected"). Now the reset waits
-- for the actions that are running, and new ones wait for the reset. Reading is never blocked.
create or replace function reset_demo_cases() returns void
language plpgsql security definer set search_path = public as $$
begin
  lock table phone_intakes, complaints in exclusive mode;
  alter table complaint_events disable trigger trg_events_no_update;
  delete from integrity_flags;
  delete from pattern_flags;
  delete from phone_intakes;
  delete from complaints; -- everything that belongs to a case goes with it (on delete cascade)
  delete from profiles where by_phone;
  alter table complaint_events enable trigger trg_events_no_update;
end $$;

-- A week starts on Monday at 00:00 in India, not at 05:30.
create or replace function public_department_weekly(p_code text)
returns table (week_start timestamptz, filed int, closed int, proven int, rejected int)
language sql stable security definer set search_path = public as $$
  select date_trunc('week', c.filed_at, 'Asia/Kolkata'), count(*)::int,
    count(*) filter (where c.closed_at is not null)::int,
    count(*) filter (where c.status = 'resolved_confirmed')::int,
    count(*) filter (where exists (select 1 from citizen_verifications v
                                   where v.complaint_id = c.id and v.decision = 'reject'))::int
  from complaints c join departments d on d.id = c.department_id
  where c.is_synthetic and d.code = p_code
  group by 1 order by 1
$$;
