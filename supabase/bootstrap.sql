-- Run ONCE per project as the `postgres` role (Supabase SQL editor). Everything else is owned by
-- glasswall_ops and applied with `pnpm db:push`.
-- Replace the two verifiers with the output of `node scripts/gen-secrets.mjs ...` (one-way hashes).

create role glasswall_app login noinherit nocreatedb nocreaterole connection limit 40 password '<APP_VERIFIER>';
create role glasswall_ops login inherit nocreatedb nocreaterole connection limit 10 password '<OPS_VERIFIER>';

-- The app may step DOWN to the end-user roles, so Row Level Security is enforced on normal reads.
grant anon, authenticated to glasswall_app with set true, inherit false;
-- The ops role owns the schema. It is used only from a developer machine and is never deployed.
grant anon, authenticated to glasswall_ops;
grant glasswall_ops to postgres;
grant usage, create on schema public to glasswall_ops;
create schema if not exists seed authorization glasswall_ops;
create schema if not exists private authorization glasswall_ops;

-- Demo personas need Supabase Auth users. This is the only object that touches the auth schema.
create or replace function private.seed_persona(p_id uuid, p_email text, p_password text, p_role text, p_department uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_email not like '%@glasswall.invalid' then
    raise exception 'only @glasswall.invalid demo personas can be created here';
  end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current,
      phone_change, phone_change_token, reauthentication_token)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
      extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
                         'role', p_role, 'department_id', p_department),
      '{}'::jsonb, now(), now(), '', '', '', '', '', '', '', '')
  on conflict (id) do update set encrypted_password = excluded.encrypted_password,
      raw_app_meta_data = excluded.raw_app_meta_data, updated_at = now();
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (p_id::text, p_id, jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
      'email', now(), now(), now())
  on conflict (provider_id, provider) do nothing;
end $$;
revoke all on function private.seed_persona(uuid, text, text, text, uuid) from public, anon, authenticated;
grant execute on function private.seed_persona(uuid, text, text, text, uuid) to glasswall_ops;
