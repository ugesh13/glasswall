-- Migration 0012: the demo reset no longer locks visitors out. TRUNCATE waits for every open page, and every
-- new page waits behind it, so the site stood still for up to half a minute. With DELETE a visitor sees the
-- old cases until the new ones are complete. The timeline stays append-only for everybody else: the protection
-- is lifted only inside this transaction, and the lock on the table keeps all other writers out meanwhile.
create or replace function reset_demo_cases() returns void
language plpgsql security definer set search_path = public as $$
begin
  alter table complaint_events disable trigger trg_events_no_update;
  delete from integrity_flags;
  delete from pattern_flags;
  delete from complaints; -- everything that belongs to a case goes with it (on delete cascade)
  alter table complaint_events enable trigger trg_events_no_update;
end $$;
revoke all on function reset_demo_cases() from public;
