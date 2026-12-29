-- Migration 0001: types and core tables. Follows docs/Database.md section 2.
-- Differences are listed in docs/DECISIONS.md (profiles have no FK to auth.users; extra tables below).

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
  id uuid primary key,                  -- equals auth.users.id for the personas that can sign in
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
  source text not null default 'demo_user' check (source in ('generator','demo_user')),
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
  remark_key text not null default '',   -- normalised remark; near-duplicates share a key (BOILERPLATE_CLOSURES)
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

-- Ground truth for the synthetic data. Readable only by the ops role that runs scripts/eval.ts.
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

create index on closures (officer_id);
create index on closures (submitted_at desc);
create index on handoffs (complaint_id, created_at);
create index on handoffs (to_officer);
create index on escalations (to_owner) where acknowledged_at is null;
create index on citizen_verifications (complaint_id);
create index on complaints (category_id);
create index on consent_log (profile_id);

create sequence complaint_ref_seq;

-- Saved auditor answers, keyed by a hash of exactly what the model was shown (docs/AUDITOR.md).
-- Survives a demo reset, unlike closure_audits.
create table audit_cache (
  input_hash text primary key,
  prompt_version text not null,
  model text not null,
  transport text not null,               -- 'messages-api' or 'claude-code-cli'
  verdict audit_verdict not null check (verdict <> 'unavailable'),
  score smallint not null check (score between 0 and 100),
  reason_codes text[] not null,
  rationale text not null,
  created_at timestamptz not null default now()
);

-- Fixed-window counters shared by every Worker instance.
create table rate_limits (
  bucket text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 1
);

-- Cache-key inputs for the sample texts offered in the demo forms.
create table demo_samples (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid,                      -- set for a seeded open case; null for a sample the citizen files
  sample_key text not null,
  kind text not null check (kind in ('weak','specific')),
  remark text not null,
  evidence_type evidence_type not null default 'none',
  evidence_note text,
  unique (sample_key, kind)
);
