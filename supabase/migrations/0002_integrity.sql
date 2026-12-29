-- Migration 0002: integrity constraints and triggers (docs/Database.md section 3).

-- Only a citizen CONFIRM of the LATEST closure can create resolved_confirmed.
-- (An old confirm must not be reusable after a reopen.)
create or replace function enforce_resolved_contract() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'resolved_confirmed' and (old.status is distinct from 'resolved_confirmed') then
    if not exists (
      select 1 from citizen_verifications v
      where v.decision = 'confirm' and v.citizen_id = new.citizen_id
        and v.closure_id = (select c.id from closures c where c.complaint_id = new.id
                            order by c.attempt desc limit 1)
    ) then
      raise exception 'resolved_confirmed requires a citizen confirm';
    end if;
  end if;
  new.updated_at = app_now();
  return new;
end $$;
create trigger trg_resolved_contract before update on complaints
for each row execute function enforce_resolved_contract();

-- A complaint can never be INSERTED as already proven by an app user. The seed script loads
-- proven cases by inserting them open, then closure + confirm, then updating the status.
create or replace function block_insert_proven() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'resolved_confirmed' then
    raise exception 'insert the case open, then verify it';
  end if;
  return new;
end $$;
create trigger trg_block_insert_proven before insert on complaints
for each row execute function block_insert_proven();

-- Timeline is append-only.
create or replace function block_event_mutation() returns trigger language plpgsql set search_path = public as $$
begin raise exception 'complaint_events is append-only'; end $$;
create trigger trg_events_no_update before update or delete on complaint_events
for each row execute function block_event_mutation();
-- Consequence: deleting a complaint fails, because the cascade hits this trigger.
-- The demo reset must use TRUNCATE, which does not fire row triggers:
create or replace function reset_demo_cases() returns void
language sql security definer set search_path = public as $$
  truncate complaints, integrity_flags, pattern_flags cascade;
$$;
revoke all on function reset_demo_cases() from public;

-- Officer cannot close their own case's verification: citizen_verifications.citizen_id must equal complaints.citizen_id.
create or replace function check_verifier() returns trigger language plpgsql set search_path = public as $$
begin
  if (select citizen_id from complaints where id = new.complaint_id) <> new.citizen_id then
    raise exception 'only the filing citizen may verify';
  end if;
  return new;
end $$;
create trigger trg_check_verifier before insert on citizen_verifications
for each row execute function check_verifier();
