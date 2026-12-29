-- Migration 0003: Row Level Security (docs/Database.md section 4).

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
alter table synthetic_truth enable row level security;   -- no policies at all = only the table owner (ops role)
alter table app_settings enable row level security;

-- helper functions read from the JWT's app_metadata (set by us at seed time; users cannot edit app_metadata)
create or replace function jwt_role() returns text language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'none') $$;
create or replace function jwt_dept() returns uuid language sql stable set search_path = '' as $$
  select nullif(auth.jwt() -> 'app_metadata' ->> 'department_id','')::uuid $$;

-- complaints
create policy c_citizen_own on complaints for select using (citizen_id = (select auth.uid()));
create policy c_staff_dept on complaints for select
  using ((select jwt_role()) in ('officer','supervisor') and department_id = (select jwt_dept()));
create policy c_admin on complaints for select using ((select jwt_role()) = 'admin');
-- NO insert/update/delete policies for end users (a direct insert could fake filed_at or status
-- and skip validation and rate limits). All state changes go through server route handlers
-- that call the state machine and use the glasswall_app role after their own authorization check.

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
create policy p_self on profiles for select using (id = (select auth.uid()));
create policy p_dept on profiles for select using (
  (select jwt_role()) in ('officer','supervisor') and department_id = (select jwt_dept()));
create policy p_admin on profiles for select using ((select jwt_role()) = 'admin');

-- integrity/pattern/eval: admin only (public sees views instead)
create policy i_admin on integrity_flags for select using ((select jwt_role()) = 'admin');
create policy ev_admin on eval_runs for select using ((select jwt_role()) = 'admin');
create policy cs_self on consent_log for select using (profile_id = (select auth.uid()));
create policy cs_ins on consent_log for insert with check (profile_id = (select auth.uid()));

-- lookup tables: signed-in users may read, nobody may write
create policy d_read on departments for select to authenticated using (true);
create policy cat_read on categories for select to authenticated using (true);
create policy sp_read on sla_policies for select to authenticated using (true);
create policy ov_read on audit_overrides for select using (exists (select 1 from closures x where x.id = closure_id));

-- No grants on base tables to anon, and read-only for signed-in users (Supabase grants more by default):
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate on all tables in schema public from authenticated;
grant insert on consent_log to authenticated;

-- Migrations run as glasswall_ops, so nothing is granted by default. Grant reads explicitly.
grant select on departments, categories, sla_policies, profiles, complaints, complaint_events, handoffs,
  closures, closure_audits, audit_overrides, citizen_verifications, escalations, integrity_flags,
  pattern_flags, eval_runs, consent_log to authenticated;
create policy pf_admin on pattern_flags for select using ((select jwt_role()) = 'admin');

alter table audit_cache enable row level security;
alter table rate_limits enable row level security;
alter table demo_samples enable row level security;

-- The website's own role. It works only after an application-level authorization check, has no
-- BYPASSRLS, cannot delete cases, cannot touch the timeline, and cannot read synthetic_truth.
do $$
declare t text;
begin
  foreach t in array array['departments','categories','sla_policies','profiles','complaints','complaint_events',
    'handoffs','closures','closure_audits','audit_overrides','citizen_verifications','escalations',
    'integrity_flags','pattern_flags','eval_runs','consent_log','app_settings','audit_cache','rate_limits','demo_samples']
  loop
    execute format('create policy app_all on %I for all to glasswall_app using (true) with check (true)', t);
    execute format('grant select on %I to glasswall_app', t);
  end loop;
end $$;
grant insert on complaints, complaint_events, handoffs, closures, closure_audits, audit_overrides,
  citizen_verifications, escalations, integrity_flags, pattern_flags, consent_log, audit_cache, rate_limits to glasswall_app;
grant update on complaints, audit_cache, rate_limits to glasswall_app;
grant update (acknowledged_at) on escalations to glasswall_app;
grant update (status) on integrity_flags to glasswall_app;
grant update (clock_offset_seconds) on app_settings to glasswall_app;
grant delete on pattern_flags, consent_log, rate_limits to glasswall_app;
grant usage on sequence complaint_ref_seq to glasswall_app;

revoke all on function app_now(), jwt_role(), jwt_dept(), enforce_resolved_contract(), block_insert_proven(),
  block_event_mutation(), check_verifier() from public;
grant execute on function app_now(), jwt_role(), jwt_dept() to anon, authenticated, glasswall_app;
