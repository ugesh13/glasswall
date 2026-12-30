-- Migration 0017: complaints by voice, and the answer "is it really fixed?" by a second call (docs/Phone.md).
-- A call has no login. The number of the case and a six-digit code stand in for it. The code is calculated
-- from a secret of the server and the case, so it is stored nowhere. Only the counts at the end are public.

-- One row per call: where the dialog stands and what was said, scrubbed. Kept for 7 days.
create table phone_intakes (
  id uuid primary key default gen_random_uuid(),          -- unguessable, so it is the key to the running call
  channel text not null check (channel in ('browser','simulator','phone')),
  lang text not null default 'en' check (lang in ('en','hi')),
  started_at timestamptz not null default now(),          -- real time, also when the demo clock is moved
  caller_hash text,                                       -- salted hash of the browser, null before consent
  caller_id uuid references profiles(id) on delete set null,
  consent_at timestamptz,                                 -- nothing the caller says is stored before this
  status text not null default 'open' check (status in ('open','filed','joined','answered','refused','ended','web_form')),
  turn smallint not null default 0,
  state jsonb not null default '{}',                      -- the step, the tries and the fields collected so far
  transcript jsonb not null default '[]',                 -- scrubbed lines, never the short code
  model text,                                             -- the model that read an answer, null if none was needed
  complaint_id uuid references complaints(id) on delete cascade
);
create index phone_intakes_started_at_idx on phone_intakes (started_at);
create index phone_intakes_caller_hash_idx on phone_intakes (caller_hash) where caller_hash is not null;
create index phone_intakes_caller_id_idx on phone_intakes (caller_id) where caller_id is not null;
create index phone_intakes_complaint_id_idx on phone_intakes (complaint_id) where complaint_id is not null;

alter table phone_intakes enable row level security;
create policy app_all on phone_intakes for all to glasswall_app using (true) with check (true);
revoke all on phone_intakes from anon, authenticated;
grant select, insert, update, delete on phone_intakes to glasswall_app;   -- delete: the 7-day rule runs by itself

-- A caller needs a row in profiles, because every case belongs to a citizen. The site may not write there, so
-- this function does one thing only: a citizen without a name, a login, an e-mail or a password.
alter table profiles add column by_phone boolean not null default false;
alter table profiles add check (not by_phone or role = 'citizen');
create function create_phone_caller() returns uuid
language sql volatile security definer set search_path = public as $$
  insert into profiles (id, role, display_name, by_phone) values (gen_random_uuid(), 'citizen', 'Phone caller', true) returning id
$$;
revoke all on function create_phone_caller() from public;
grant execute on function create_phone_caller() to glasswall_app;

-- What the public may know about phone cases: three counts, like for every other case.
create function public_channel_counts() returns table (channel text, filed int, closed int, proven int)
language sql stable security definer set search_path = public as $$
  select c.channel, count(*)::int, count(*) filter (where c.closed_at is not null)::int, count(*) filter (where c.status = 'resolved_confirmed')::int
  from complaints c where c.is_synthetic group by 1 order by 1
$$;
revoke all on function public_channel_counts() from public;
grant execute on function public_channel_counts() to anon, authenticated, glasswall_app;

-- The demo reset, the 30-day rule and "delete my data" now cover calls too.
create or replace function reset_demo_cases() returns void
language plpgsql security definer set search_path = public as $$
begin
  alter table complaint_events disable trigger trg_events_no_update;
  delete from integrity_flags;
  delete from pattern_flags;
  delete from phone_intakes;
  delete from complaints; -- everything that belongs to a case goes with it (on delete cascade)
  delete from profiles where by_phone;
  alter table complaint_events enable trigger trg_events_no_update;
end $$;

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
  delete from phone_intakes where started_at < now() - make_interval(days => least(days, 7));
  delete from consent_log where accepted_at < border;
  get diagnostics consents = row_count;
  delete from profiles p where p.by_phone and p.created_at < border
    and not exists (select 1 from complaints c where c.citizen_id = p.id) and not exists (select 1 from me_toos m where m.citizen_id = p.id)
    and not exists (select 1 from complaint_events e where e.actor_id = p.id) and not exists (select 1 from phone_intakes i where i.caller_id = p.id);
  return next;
end $$;

create or replace function erase_person(person uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  touched int;
begin
  delete from phone_intakes i using complaints c where c.id = i.complaint_id and c.citizen_id = person and c.source = 'demo_user';
  delete from phone_intakes where caller_id = person;
  update complaints set title = 'Removed on request', description = 'The text was removed at the request of the person who wrote it.', locality_text = null
    where citizen_id = person and source = 'demo_user';
  get diagnostics touched = row_count;
  update citizen_verifications set comment = null where citizen_id = person;
  alter table complaint_events disable trigger trg_events_no_update;
  update complaint_events set payload = payload - 'text' - 'urgentReason' - 'comment'
    where actor_id = person and payload ?| array['text', 'urgentReason', 'comment'];
  alter table complaint_events enable trigger trg_events_no_update;
  delete from me_toos where citizen_id = person;
  delete from consent_log where profile_id = person;
  return touched;
end $$;
