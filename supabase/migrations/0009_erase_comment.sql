-- Migration 0009: a comment typed while reopening a confirmed case is kept in the timeline entry
-- (there is no new closure to attach it to), so "delete my data" has to remove it as well.
create or replace function erase_person(person uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  touched int;
begin
  update complaints set title = 'Removed on request', description = 'The text was removed at the request of the person who wrote it.'
    where citizen_id = person and source = 'demo_user';
  get diagnostics touched = row_count;
  update citizen_verifications set comment = null where citizen_id = person;
  alter table complaint_events disable trigger trg_events_no_update;
  update complaint_events set payload = payload - 'text' - 'urgentReason' - 'comment'
    where actor_id = person and payload ?| array['text', 'urgentReason', 'comment'];
  alter table complaint_events enable trigger trg_events_no_update;
  delete from consent_log where profile_id = person;
  return touched;
end $$;
revoke all on function erase_person(uuid) from public;
grant execute on function erase_person(uuid) to glasswall_app;
