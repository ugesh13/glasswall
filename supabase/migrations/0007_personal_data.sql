-- Migration 0007: "delete my data" (docs/Compliance.md). Removes what a visitor typed and keeps the
-- skeleton of the case (dates, holders, statuses), because the public record must stay complete.
-- Only complaints typed by visitors are touched. The generated ones contain nobody's data.
create or replace function erase_person(person uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  touched int;
begin
  update complaints set title = 'Removed on request', description = 'The text was removed at the request of the person who wrote it.'
    where citizen_id = person and source = 'demo_user';
  get diagnostics touched = row_count;
  update citizen_verifications set comment = null where citizen_id = person;
  -- The timeline is append-only for everybody else. This one function may blank a person's own words.
  alter table complaint_events disable trigger trg_events_no_update;
  update complaint_events set payload = payload - 'text' - 'urgentReason' where actor_id = person and payload ?| array['text', 'urgentReason'];
  alter table complaint_events enable trigger trg_events_no_update;
  delete from consent_log where profile_id = person;
  return touched;
end $$;
revoke all on function erase_person(uuid) from public;
grant execute on function erase_person(uuid) to glasswall_app;
