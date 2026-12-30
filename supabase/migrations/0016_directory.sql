-- Migration 0016: where a problem is and who is responsible for it (wards, offices), ready e-mails about an
-- escalation, and "me too" for a problem somebody else has reported. The directory holds public facts from
-- official pages only (data/directory/, loaded by `pnpm directory`). The website may read it, not change it.
create table wards (
  code text primary key check (code ~ '^(CENTRAL|NORTH|EAST|SOUTH|WEST)-[0-9]{1,3}$'),
  number smallint not null,
  name text not null,
  corporation text not null check (corporation in ('Central','North','East','South','West')),
  assembly text not null,
  source_url text not null,
  retrieved_on date not null,
  unique (corporation, number)
);
create table offices (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  corporation text check (corporation in ('Central','North','East','South','West')),  -- null: not tied to one
  ward_codes text[] not null default '{}',                                             -- empty: every ward
  department_id uuid references departments(id),                                       -- null: city matters
  role text not null check (role in ('helpline','ward_office','zonal_office','commissioner','chief_commissioner')),
  name text not null,
  public_phone text check (public_phone ~ '^[0-9]{3,12}$'),  -- null: no public number found
  public_email text,
  note text,
  source_url text not null,
  retrieved_on date not null,
  verified boolean not null default false                    -- every contact in the row was seen on source_url
);
create index offices_department_id_idx on offices (department_id);

alter table complaints
  add column ward_code text references wards(code),
  add column locality_text text check (char_length(locality_text) <= 120),   -- scrubbed words of the citizen, never public
  add column channel text not null default 'web' check (channel in ('web','phone')),
  add column me_too_count int not null default 0 check (me_too_count >= 0);
create index complaints_ward_code_idx on complaints (ward_code, category_id) where ward_code is not null;

-- Who joined whose case. The person who filed never learns who it was.
create table me_toos (
  complaint_id uuid not null references complaints(id) on delete cascade,
  citizen_id uuid not null references profiles(id),
  ref_no text not null,                  -- copied, because the person who joined may not read the case itself
  created_at timestamptz not null default app_now(),
  primary key (complaint_id, citizen_id)
);
create index me_toos_citizen_id_idx on me_toos (citizen_id);

-- One ready e-mail per escalation. Nothing leaves by itself: a person has to press the button.
create table email_drafts (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references complaints(id) on delete cascade,
  office_id uuid references offices(id) on delete set null,
  level smallint not null check (level between 1 and 3),
  cycle smallint not null,
  to_email text,                         -- the office's public address, null when none is published
  subject text not null,
  body text not null,                    -- fixed wording and facts of the case, no words of the citizen
  status text not null default 'draft' check (status in ('draft','approved','sent','blocked')),
  block_reason text,
  created_at timestamptz not null default app_now(),
  approved_by uuid references profiles(id),
  sent_at timestamptz,
  unique (complaint_id, level, cycle)    -- exactly one, however often the deadline check runs
);
create index email_drafts_created_at_idx on email_drafts (created_at desc);

alter table wards enable row level security;
alter table offices enable row level security;
alter table me_toos enable row level security;
alter table email_drafts enable row level security;
create policy w_read on wards for select to authenticated using (true);
create policy o_read on offices for select to authenticated using (true);
create policy ed_read on email_drafts for select to authenticated using (
  (select jwt_role()) in ('supervisor','admin') and exists (select 1 from complaints c where c.id = complaint_id));
create policy mt_self on me_toos for select to authenticated using (citizen_id = (select auth.uid()));
create policy app_read on wards for select to glasswall_app using (true);
create policy app_read on offices for select to glasswall_app using (true);
create policy app_all on me_toos for all to glasswall_app using (true) with check (true);
create policy app_all on email_drafts for all to glasswall_app using (true) with check (true);
revoke all on wards, offices, me_toos, email_drafts from anon, authenticated;
grant select on wards, offices, me_toos, email_drafts to authenticated;
grant select on wards, offices, me_toos, email_drafts to glasswall_app;
grant insert on me_toos, email_drafts to glasswall_app;
grant update (status, block_reason, approved_by, sent_at) on email_drafts to glasswall_app;

-- "Delete my data" also removes the words about the place and the link to cases the person joined.
create or replace function erase_person(person uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  touched int;
begin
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
