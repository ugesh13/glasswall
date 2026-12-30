# File 4 of 15: docs/Database.md

*(Backend schema: tables, columns, relationships, RLS. Your document #5, with `docs/Auth.md` for the authentication flow.)*

## 1. Entity overview

```
auth.users 1--1 profiles (role, department, pseudonym)
departments 1--* categories 1--* sla_policies
departments 1--* complaints *--1 profiles(citizen)
complaints 1--* complaint_events      (append-only timeline)
complaints 1--* handoffs
complaints 1--* closures 1--1 closure_audits
complaints 1--* citizen_verifications
complaints 1--* escalations
complaints 1--0..1 synthetic_truth    (ground-truth labels; NEVER exposed to the app UI)
integrity_flags, pattern_flags, eval_runs, consent_log, app_settings, audit_overrides
public views: v_public_scoreboard, v_public_complaints, v_public_custody, v_public_timeline,
              v_public_patterns, v_public_metrics
```

## 2. Migration 0001: types and core tables

```sql
create extension if not exists pgcrypto;

create type user_role as enum ('citizen','officer','supervisor','admin');
create type complaint_status as enum (
  'filed','assigned','in_progress','pending_citizen_info',
  'closure_submitted','closure_returned','awaiting_citizen_verification',
  'resolved_confirmed','rejected_reopened','closed_unverified');
create type priority_level as enum ('low','normal','urgent');
create type evidence_type as enum ('none','inspection_note','document_ref','photo_ref');
create type audit_verdict as enum ('genuine','suspect','invalid','unavailable');
create type verify_decision as enum ('confirm','reject');
create type escalation_reason as enum ('sla_breach','citizen_rejection','audit_override');

create table app_settings (
  id int primary key default 1 check (id = 1),
  clock_offset_seconds bigint not null default 0,
  demo_mode boolean not null default true
);
insert into app_settings default values;

create or replace function app_now() returns timestamptz
language sql stable security definer set search_path = public as $$  -- definer: public views call it as anon
  select now() + make_interval(secs => clock_offset_seconds) from app_settings where id = 1
$$;

create table departments (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,           -- e.g. 'PEN'
  name text not null
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references departments(id),
  name text not null,
  unique (department_id, name)
);

create table sla_policies (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references departments(id),
  priority priority_level not null,
  sla_hours int not null check (sla_hours > 0),
  unique (department_id, priority)
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null,
  display_name text not null,           -- synthetic names only
  pseudonym text unique,                -- 'OFF-014' for officers/supervisors; shown publicly
  department_id uuid references departments(id),
  is_head boolean not null default false,  -- the one supervisor per department who receives L2
  created_at timestamptz not null default now(),
  check (role in ('citizen','admin') or (department_id is not null and pseudonym is not null)),
  check (not is_head or role = 'supervisor')
);
create unique index one_head_per_department on profiles (department_id) where is_head;

create table complaints (
  id uuid primary key default gen_random_uuid(),
  ref_no text unique not null,          -- 'GW/2026/PEN/000123'
  citizen_id uuid not null references profiles(id),
  department_id uuid not null references departments(id),
  category_id uuid not null references categories(id),
  title text not null check (char_length(title) between 5 and 120),
  description text not null check (char_length(description) between 20 and 1500),
  zone text not null,
  priority priority_level not null default 'normal',
  status complaint_status not null default 'filed',
  owner_id uuid references profiles(id),
  escalation_level smallint not null default 0 check (escalation_level between 0 and 3),
  filed_at timestamptz not null default app_now(),
  sla_hours int not null,                -- snapshot at filing
  sla_started_at timestamptz not null default app_now(),
  paused_at timestamptz,                 -- non-null while pending_citizen_info
  paused_total_seconds bigint not null default 0,
  sla_stopped_at timestamptz,            -- set when a closure reaches the citizen; null again on reject
  reopen_count smallint not null default 0,
  closed_at timestamptz,
  proven_at timestamptz,
  is_synthetic boolean not null default true,
  updated_at timestamptz not null default app_now()
);
create index on complaints (department_id, status);
create index on complaints (citizen_id);
create index on complaints (owner_id);
create index on complaints (status, sla_started_at);

create table complaint_events (
  id bigint generated always as identity primary key,
  complaint_id uuid not null references complaints(id) on delete cascade,
  event_type text not null,              -- filed, assigned, handoff, info_requested, info_received, closure_submitted, audit_completed, closure_returned, override, verified_confirm, verified_reject, escalated, auto_expired, flagged
  actor_id uuid references profiles(id), -- null = system
  actor_role text not null,              -- citizen|officer|supervisor|admin|system
  payload jsonb not null default '{}',
  created_at timestamptz not null default app_now()
);
create index on complaint_events (complaint_id, created_at);

-- One row for EVERY change of holder: first assignment, hand-off, reopen, escalation.
-- "Who held it, for how long" (GW-3 background) is computed from this table.
create table handoffs (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references complaints(id) on delete cascade,
  from_officer uuid references profiles(id),
  to_officer uuid not null references profiles(id),
  kind text not null check (kind in ('assign','handoff','reopen','escalation')),
  reason text not null check (char_length(reason) >= 10),  -- free text: never public
  created_at timestamptz not null default app_now()
);

create table closures (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references complaints(id) on delete cascade,
  officer_id uuid not null references profiles(id),
  remark text not null check (char_length(remark) >= 20),
  evidence_type evidence_type not null default 'none',
  evidence_note text,
  attempt smallint not null default 1,
  device_hash text,                      -- synthetic; compared by the SELF_CONFIRM detector
  submitted_at timestamptz not null default app_now(),
  unique (complaint_id, attempt)
);

create table closure_audits (
  id uuid primary key default gen_random_uuid(),
  closure_id uuid not null unique references closures(id) on delete cascade,
  verdict audit_verdict not null,
  score smallint check (score between 0 and 100),
  reason_codes text[] not null default '{}',
  rationale text,
  model text, prompt_version text,
  input_hash text not null,              -- cache key
  from_cache boolean not null default false,
  latency_ms int, input_tokens int, output_tokens int,
  raw_json jsonb,
  created_at timestamptz not null default app_now()
);
create index on closure_audits (input_hash);

create table audit_overrides (
  id uuid primary key default gen_random_uuid(),
  closure_id uuid not null references closures(id) on delete cascade,
  officer_id uuid not null references profiles(id),
  justification text not null check (char_length(justification) >= 30),
  created_at timestamptz not null default app_now()
);

create table citizen_verifications (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references complaints(id) on delete cascade,
  closure_id uuid not null references closures(id) on delete cascade,
  citizen_id uuid not null references profiles(id),
  decision verify_decision not null,
  reason_code text,                      -- NOT_FIXED, WRONG_ISSUE, PARTIAL, NO_CONTACT, OTHER
  comment text check (char_length(comment) <= 500),
  device_hash text,                      -- synthetic; used by integrity detector
  created_at timestamptz not null default app_now(),
  unique (closure_id, citizen_id),
  check (decision = 'confirm' or reason_code is not null)
);

create table escalations (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references complaints(id) on delete cascade,
  level smallint not null check (level between 1 and 3),
  reason escalation_reason not null,
  cycle smallint not null default 0,     -- = complaints.reopen_count, so a breach after a reopen still counts
  from_owner uuid references profiles(id),
  to_owner uuid references profiles(id),
  triggered_at timestamptz not null default app_now(),
  acknowledged_at timestamptz,
  notice text,                           -- auto-generated escalation notice (GW-3 bonus)
  unique (complaint_id, level, reason, cycle)   -- idempotency
);

create table integrity_flags (
  id uuid primary key default gen_random_uuid(),
  kind text not null,                    -- DUPLICATE_FLOOD, BURST_REJECTION, SELF_CONFIRM, TEMPLATE_TEXT
  subject_type text not null,            -- citizen|officer|complaint|department
  subject_id text not null,
  score numeric not null,
  details jsonb not null default '{}',
  status text not null default 'open' check (status in ('open','dismissed','confirmed')),
  created_at timestamptz not null default app_now()
);

create table pattern_flags (
  id uuid primary key default gen_random_uuid(),
  kind text not null,                    -- CHRONIC_DELAY, HIGH_REJECTION, BOILERPLATE_CLOSURES, BURST_CLOSING, OVERRIDE_HEAVY, CLOSE_THEN_SILENCE
  scope text not null check (scope in ('department','officer','zone')),
  department_id uuid references departments(id),
  officer_pseudonym text,
  zone text,
  n int not null, stat numeric not null, threshold numeric not null,
  computed_at timestamptz not null default app_now()
);

create table eval_runs (
  id uuid primary key default gen_random_uuid(),
  run_at timestamptz not null default now(),
  git_sha text, model text, prompt_version text, dataset_version text,
  split text not null check (split in ('dev','test')),
  results jsonb not null                 -- see docs/EVAL.md for the exact shape
);

create table consent_log (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  document text not null,                -- privacy|terms|data_disclosure
  version text not null,
  accepted_at timestamptz not null default now()
);

-- Ground truth for the synthetic data. Used ONLY by scripts/eval.ts with the service role.
create table synthetic_truth (
  complaint_id uuid primary key references complaints(id) on delete cascade,
  split text not null check (split in ('dev','test')),
  truly_resolved boolean not null,
  closure_quality text not null,         -- GENUINE_SPECIFIC, TERSE_GENUINE, BOILERPLATE, FLUENT_GENERIC, NO_EVIDENCE, CONTRADICTS, WRONG_ISSUE, REFERRED_AWAY, CITIZEN_BLAMED, AMBIGUOUS
  closure_is_fake boolean,               -- null when AMBIGUOUS
  expected_escalation_level smallint not null default 0,
  is_manipulation boolean not null default false,
  manipulation_kind text
);
```

## 3. Migration 0002: integrity constraints and triggers

```sql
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
create or replace function block_insert_proven() returns trigger language plpgsql as $$
begin
  if new.status = 'resolved_confirmed' then
    raise exception 'insert the case open, then verify it';
  end if;
  return new;
end $$;
create trigger trg_block_insert_proven before insert on complaints
for each row execute function block_insert_proven();

-- Timeline is append-only.
create or replace function block_event_mutation() returns trigger language plpgsql as $$
begin raise exception 'complaint_events is append-only'; end $$;
create trigger trg_events_no_update before update or delete on complaint_events
for each row execute function block_event_mutation();
-- Consequence: deleting a complaint fails, because the cascade hits this trigger.
-- The demo reset lifts the trigger inside its own transaction. The first version used TRUNCATE, but that
-- locked every visitor out while it waited for open pages (replaced in migration 0012, 30 Dec):
create or replace function reset_demo_cases() returns void
language plpgsql security definer set search_path = public as $$
begin
  alter table complaint_events disable trigger trg_events_no_update;
  delete from integrity_flags;
  delete from pattern_flags;
  delete from complaints;
  alter table complaint_events enable trigger trg_events_no_update;
end $$;
revoke all on function reset_demo_cases() from public, anon, authenticated;
grant execute on function reset_demo_cases() to service_role;

-- Officer cannot close their own case's verification: citizen_verifications.citizen_id must equal complaints.citizen_id.
create or replace function check_verifier() returns trigger language plpgsql as $$
begin
  if (select citizen_id from complaints where id = new.complaint_id) <> new.citizen_id then
    raise exception 'only the filing citizen may verify';
  end if;
  return new;
end $$;
create trigger trg_check_verifier before insert on citizen_verifications
for each row execute function check_verifier();
```

## 4. Migration 0003: Row Level Security

```sql
alter table departments enable row level security;
alter table categories enable row level security;
alter table sla_policies enable row level security;
alter table profiles enable row level security;
alter table complaints enable row level security;
alter table complaint_events enable row level security;
alter table handoffs enable row level security;
alter table closures enable row level security;
alter table closure_audits enable row level security;
alter table audit_overrides enable row level security;
alter table citizen_verifications enable row level security;
alter table escalations enable row level security;
alter table integrity_flags enable row level security;
alter table pattern_flags enable row level security;
alter table eval_runs enable row level security;
alter table consent_log enable row level security;
alter table synthetic_truth enable row level security;   -- no policies at all = service role only
alter table app_settings enable row level security;

-- helper functions read from the JWT's app_metadata (set by us at seed time; users cannot edit app_metadata)
create or replace function jwt_role() returns text language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'none') $$;
create or replace function jwt_dept() returns uuid language sql stable as $$
  select nullif(auth.jwt() -> 'app_metadata' ->> 'department_id','')::uuid $$;

-- complaints
create policy c_citizen_own on complaints for select using (citizen_id = auth.uid());
create policy c_staff_dept on complaints for select
  using (jwt_role() in ('officer','supervisor') and department_id = jwt_dept());
create policy c_admin on complaints for select using (jwt_role() = 'admin');
-- NO insert/update/delete policies for end users (a direct insert could fake filed_at or status
-- and skip validation and rate limits). All state changes go through server route handlers
-- that call the state machine and use the service role after their own authorization check.

-- complaint_events: readable if the parent complaint is readable
create policy e_read on complaint_events for select using (
  exists (select 1 from complaints c where c.id = complaint_id));  -- inherits complaints RLS

-- closures / audits / escalations / handoffs: same inheritance pattern
create policy cl_read on closures for select using (exists (select 1 from complaints c where c.id = complaint_id));
create policy au_read on closure_audits for select using (exists (select 1 from closures x where x.id = closure_id));
create policy es_read on escalations for select using (exists (select 1 from complaints c where c.id = complaint_id));
create policy ho_read on handoffs for select using (exists (select 1 from complaints c where c.id = complaint_id));

-- verifications: citizen sees own; staff see via complaint
create policy v_read on citizen_verifications for select using (exists (select 1 from complaints c where c.id = complaint_id));

-- profiles: a user reads own profile; staff read colleagues in same department (pseudonym + display_name)
create policy p_self on profiles for select using (id = auth.uid());
create policy p_dept on profiles for select using (
  jwt_role() in ('officer','supervisor') and department_id = jwt_dept());
create policy p_admin on profiles for select using (jwt_role() = 'admin');

-- integrity/pattern/eval: admin only (public sees views instead)
create policy i_admin on integrity_flags for select using (jwt_role() = 'admin');
create policy ev_admin on eval_runs for select using (jwt_role() = 'admin');
create policy cs_self on consent_log for select using (profile_id = auth.uid());
create policy cs_ins on consent_log for insert with check (profile_id = auth.uid());

-- lookup tables: signed-in users may read, nobody may write
create policy d_read on departments for select to authenticated using (true);
create policy cat_read on categories for select to authenticated using (true);
create policy sp_read on sla_policies for select to authenticated using (true);
create policy ov_read on audit_overrides for select using (exists (select 1 from closures x where x.id = closure_id));

-- No grants on base tables to anon, and read-only for signed-in users (Supabase grants more by default):
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate on all tables in schema public from authenticated;
grant insert on consent_log to authenticated;
```

**Caution for the agent:** inherited-RLS subqueries run with the caller's rights, so the `exists (select 1 from complaints ...)` pattern respects `complaints` policies. Test it (section 7).

## 5. Migration 0004: public views (the only thing `anon` can read)

```sql
-- Aggregate scoreboard. No citizen or officer identifiers.
create view v_public_scoreboard as
select
  d.code, d.name as department,
  count(*)                                                       as filed,
  count(*) filter (where c.closed_at is not null)                as closed,
  count(*) filter (where c.status = 'resolved_confirmed')        as proven,
  round(100.0 * count(*) filter (where c.status = 'resolved_confirmed')
    / nullif(count(*) filter (where c.closed_at is not null), 0), 1) as closure_verification_rate,  -- GW-3 bonus
  count(*) filter (where c.status = 'closed_unverified')         as closed_unverified,
  count(*) filter (where c.status = 'rejected_reopened' or c.reopen_count > 0) as rejected_or_reopened,
  count(*) filter (where c.escalation_level >= 1)                as escalated,
  count(*) filter (where c.escalation_level >= 1
                   and exists (select 1 from escalations e where e.complaint_id = c.id and e.reason='sla_breach')) as sla_breached,
  percentile_cont(0.5) within group (
    order by extract(epoch from (c.proven_at - c.filed_at))/3600
  ) filter (where c.proven_at is not null)                       as median_hours_to_proven
from complaints c join departments d on d.id = c.department_id
where c.is_synthetic
group by d.code, d.name;

-- Individual public rows: no citizen id, no free text from citizens, owner shown only as pseudonym.
create view v_public_complaints as
select c.ref_no, d.code as dept_code, cat.name as category, c.zone, c.priority,
       c.status, c.escalation_level, c.filed_at, c.closed_at, c.proven_at,
       p.pseudonym as owner_pseudonym
from complaints c
join departments d on d.id = c.department_id
join categories cat on cat.id = c.category_id
left join profiles p on p.id = c.owner_id
where c.is_synthetic;

-- PUBLIC AUDIT TRAIL (GW-3 objective: "publicly auditable"). Who held the case, for how long.
create view v_public_custody as
select c.ref_no, p.pseudonym as holder, h.kind, h.created_at as held_from,
       lead(h.created_at) over w as held_until,           -- null = last holder
       round((extract(epoch from (
         coalesce(lead(h.created_at) over w, c.proven_at, app_now()) - h.created_at))/3600)::numeric, 1) as hours_held
from handoffs h
join complaints c on c.id = h.complaint_id
join profiles p on p.id = h.to_officer
where c.is_synthetic
window w as (partition by h.complaint_id order by h.created_at, h.id);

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
select kind, scope, d.code as dept_code, officer_pseudonym, zone, n, stat, threshold, computed_at
from pattern_flags f left join departments d on d.id = f.department_id;

create view v_public_metrics as
select run_at, model, prompt_version, dataset_version, split, results
from eval_runs where split = 'test' order by run_at desc limit 1;

revoke all on v_public_scoreboard, v_public_complaints, v_public_custody, v_public_timeline,
  v_public_patterns, v_public_metrics from anon, authenticated;
grant select on v_public_scoreboard, v_public_complaints, v_public_custody, v_public_timeline,
  v_public_patterns, v_public_metrics to anon, authenticated;
```

**Expected advisor warning:** Supabase's security advisor flags these views as running with their owner's rights. That is deliberate here: it is how `anon` sees safe columns without any access to the base tables. Check the column list instead of "fixing" the warning.

**`closed_at` rule:** set it when a closure is sent to the citizen (genuine verdict or override). Do not clear it on a reject, so "closed" keeps meaning "the department claimed it was done".

**Reminder:** closure remarks shown publicly must pass through `scrubPII()` in the app. They are not in any public view by default; if you add them, add a scrubbed column computed in a server job, never raw text.

## 6. Seed requirements (`supabase/seed/`)

- 8 departments, 3 to 5 categories each, SLA policies for each (urgent 48, normal 120, low 240).
- Personas, created through the Supabase Admin API in `scripts/seed.ts` (not SQL), with `app_metadata` = `{role, department_id}`: citizens Asha and Ravi; officers OFF-014 and OFF-021 in the same department; supervisor SUP-02 (L1); department head SUP-01 with `is_head = true` (L2); admin. SUP-01 has no login button; L2 only needs an owner to point at. L3 has no account: store `to_owner = null` and show "Nodal grievance officer". All emails are `@glasswall.invalid` (reserved invalid TLD, never routable).
- Bulk synthetic cases from `data/synth/*.json` (see `docs/SYNTH.md`), including `synthetic_truth` rows.

## 7. Schema tests the agent must write (`tests/integration/rls.test.ts`)

1. Anonymous client: `select * from complaints` returns permission denied or zero rows; `select * from v_public_scoreboard` works.
2. Citizen Asha cannot read Ravi's complaint by id.
3. Officer in dept A cannot read dept B complaints.
4. No end-user client can `update complaints set status='resolved_confirmed'` (RLS has no update policy, and the trigger would reject it anyway).
5. Inserting `citizen_verifications` for someone else's complaint fails.
6. `synthetic_truth` is unreadable for every non-service client.
7. `complaint_events` update and delete both raise; `reset_demo_cases()` still works with the service role.
8. After confirm, reopen and a new closure, setting `resolved_confirmed` without a NEW confirm fails.
9. A citizen client cannot insert into `complaints` directly.
10. `v_public_custody` hours for a fixture with 3 holders add up to the total time held.

## 8. Later tables

The migrations in `supabase/migrations/` are the truth. The SQL above is the first version. In particular, the site does not use `service_role`, but the role `glasswall_app` (`supabase/bootstrap.sql`). These came later:

| Migration | Tables | Who may read |
|---|---|---|
| 0013 | Saved audits per model (`audit_cache` key), `closure_audits.provider` | Unchanged |
| 0014 | View `v_public_metric_runs`: the newest evaluation run of each model | Everybody |
| 0015 | `real_ward_stats`, `real_data_source`: counts from real public data | Only the site itself. Visitors get totals from the function `public_reality_check()` |
| 0016 | `wards`, `offices`: the public directory | Signed-in people. The site can read but not change them |
| 0016 | `me_toos`: who joined whose case | Only the person who joined |
| 0016 | `email_drafts`: one ready e-mail per case, level and cycle | Supervisors of the department and the admin |
| 0017 | `phone_intakes`: one row per call to the helpline, deleted after 7 days (`docs/Phone.md`) | Only the site itself |
| 0017 | `profiles.by_phone`, function `create_phone_caller()` | As before |
| 0017 | Function `public_channel_counts()`: how many cases per channel were filed, closed and proven | Everybody |
| 0016 | On `complaints`: `ward_code`, `locality_text` (scrubbed), `channel`, `me_too_count` | Same as the case. In no public view |
| 0018 | `app_settings.last_sweep_at`: when the deadline check last ran. The demo reset waits for running actions. Weeks of the chart start on Monday 00:00 in India | As before |
