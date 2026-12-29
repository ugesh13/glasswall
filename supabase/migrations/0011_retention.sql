-- Migration 0011: retention (docs/Compliance.md, B2 step 5). `pnpm purge:demo` removes complete cases that
-- visitors filed more than N days ago, and old consent records. Generated cases contain nobody's data and stay.
-- Only the maintenance role may run it. The website cannot delete a case.
create or replace function purge_visitor_data(days int) returns table (cases int, consents int)
language plpgsql security definer set search_path = public as $$
declare
  border timestamptz := now() - make_interval(days => days);
begin
  if days is null or days < 0 then raise exception 'days must be 0 or more'; end if;
  delete from integrity_flags f using complaints c
    where c.source = 'demo_user' and c.filed_at < border and (f.subject_id = c.id::text or f.details -> 'complaintIds' ? c.id::text);
  alter table complaint_events disable trigger trg_events_no_update;
  delete from complaints c where c.source = 'demo_user' and c.filed_at < border;
  get diagnostics cases = row_count;
  alter table complaint_events enable trigger trg_events_no_update;
  delete from consent_log where accepted_at < border;
  get diagnostics consents = row_count;
  return next;
end $$;
revoke all on function purge_visitor_data(int) from public;

-- Both columns are searched when a person asks for their data to be removed or exported.
create index if not exists complaint_events_actor_id_idx on complaint_events (actor_id);
create index if not exists citizen_verifications_citizen_id_idx on citizen_verifications (citizen_id);
