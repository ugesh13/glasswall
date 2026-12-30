-- Migration 0015: a second, clearly separate lens on real public data (docs/DATA.md, part 2). Counts only:
-- no complaint, no name, no remark. Loaded by `pnpm real-data` with the maintenance role. Nothing here is
-- connected to the demo cases.
create table real_ward_stats (
  ward text not null check (length(ward) between 1 and 80),
  category text not null check (length(category) between 1 and 80),
  year smallint not null check (year between 2020 and 2030),
  filed int not null check (filed > 0),
  closed int not null check (closed between 0 and filed),
  rated int not null check (rated between 0 and closed),
  one_star int not null check (one_star between 0 and rated),
  reopened int not null check (reopened between 0 and filed),
  one_star_share numeric generated always as (case when rated > 0 then round(one_star::numeric / rated, 4) end) stored,
  reopen_share numeric generated always as (round(reopened::numeric / filed, 4)) stored,
  primary key (ward, category, year)
);
create table real_data_source (
  id smallint primary key default 1 check (id = 1),
  name text not null, page_url text not null, file_url text not null, licence text not null, licence_url text not null,
  file_sha256 text not null, retrieved_on date not null, period_from date not null, period_to date not null,
  rows_read int not null, rows_dropped int not null
);
alter table real_ward_stats enable row level security;
alter table real_data_source enable row level security;
create policy app_all on real_ward_stats for select to glasswall_app using (true);
create policy app_all on real_data_source for select to glasswall_app using (true);
revoke all on real_ward_stats, real_data_source from anon, authenticated;
grant select on real_ward_stats, real_data_source to glasswall_app;

-- The public sees sums. A share of ratings is shown only where at least 30 people rated.
create function public_reality_check() returns jsonb
language sql stable security definer set search_path = public as $$
  with totals as (select sum(filed)::int as filed, sum(closed)::int as closed, sum(rated)::int as rated, sum(one_star)::int as one_star, sum(reopened)::int as reopened from real_ward_stats),
  grouped as (
    select 'year' as kind, year::text as name, sum(filed)::int as filed, sum(closed)::int as closed, sum(rated)::int as rated, sum(one_star)::int as one_star from real_ward_stats group by year
    union all select 'category', category, sum(filed)::int, sum(closed)::int, sum(rated)::int, sum(one_star)::int from real_ward_stats group by category
    union all select 'ward', ward, sum(filed)::int, sum(closed)::int, sum(rated)::int, sum(one_star)::int from real_ward_stats group by ward
  ), ranked as (select *, row_number() over (partition by kind order by filed desc, name) as place, count(*) over (partition by kind) as of_all from grouped),
  shown as (select kind, name, filed, closed, rated, case when rated >= 30 then one_star end as one_star, place, of_all from ranked where kind = 'year' or place <= 10)
  select case when (select filed from totals) is null then null else jsonb_build_object(
    'source', (select to_jsonb(s) - 'id' from real_data_source s where id = 1),
    'totals', (select to_jsonb(t) from totals t),
    'years', (select jsonb_agg(to_jsonb(s) - 'kind' - 'place' - 'of_all' order by s.name) from shown s where kind = 'year'),
    'categories', (select jsonb_agg(to_jsonb(s) - 'kind' - 'place' - 'of_all' order by s.place) from shown s where kind = 'category'),
    'wards', (select jsonb_agg(to_jsonb(s) - 'kind' - 'place' - 'of_all' order by s.place) from shown s where kind = 'ward'),
    'categoryCount', (select max(of_all) from ranked where kind = 'category'),
    'wardCount', (select max(of_all) from ranked where kind = 'ward')) end
$$;
revoke all on function public_reality_check() from public;
grant execute on function public_reality_check() to anon, authenticated, glasswall_app;
