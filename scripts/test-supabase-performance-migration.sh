#!/usr/bin/env bash
set -euo pipefail

: "${PGHOST:?PGHOST is required}"
: "${PGDATABASE:?PGDATABASE is required}"

psql -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
  create role anon nologin;
exception when duplicate_object then null;
end $$;
do $$ begin
  create role authenticated nologin;
exception when duplicate_object then null;
end $$;
do $$ begin
  create role service_role nologin;
exception when duplicate_object then null;
end $$;

create schema if not exists auth;
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table auth.users (id uuid primary key);
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade);
create table public.academy_course_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  primary key (user_id, course_id)
);
create table public.certificate_orders (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.academy_course_progress enable row level security;
alter table public.certificate_orders enable row level security;

create policy "Profiles are readable by owner" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Profiles are insertable by owner" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Profiles are updatable by owner" on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
create policy "Users manage their own profile" on public.profiles
  for all to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Read own academy progress" on public.academy_course_progress
  for select to authenticated using (auth.uid() = user_id);
create policy "Read own certificate orders" on public.certificate_orders
  for select to authenticated using (auth.uid() = user_id);

grant usage on schema public, auth to authenticated;
grant execute on function auth.uid() to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.academy_course_progress, public.certificate_orders to authenticated;

insert into auth.users(id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333333');
insert into public.profiles(id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222');
insert into public.academy_course_progress(user_id, course_id) values
  ('11111111-1111-4111-8111-111111111111', 'foundations'),
  ('22222222-2222-4222-8222-222222222222', 'foundations');
insert into public.certificate_orders(id, user_id) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222');
SQL

psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261129010000_rls_performance_tuning.sql

psql -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare
  profile_count integer;
  policy_count integer;
  policy_cmds text;
  index_exists boolean;
  rls_enabled boolean;
begin
  select count(*) into profile_count
  from pg_policies
  where schemaname = 'public'
    and tablename = 'profiles'
    and policyname = 'Users manage their own profile';
  if profile_count <> 0 then raise exception 'redundant profile ALL policy still exists'; end if;

  select count(*) into policy_count
  from pg_policies
  where schemaname = 'public'
    and tablename = 'profiles';
  if policy_count <> 3 then raise exception 'expected exactly 3 profile owner policies, got %', policy_count; end if;

  select string_agg(cmd, ',' order by cmd) into policy_cmds
  from pg_policies
  where schemaname = 'public'
    and tablename = 'profiles';
  if policy_cmds <> 'INSERT,SELECT,UPDATE' then
    raise exception 'unexpected profile policy commands: %', policy_cmds;
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'academy_course_progress'
      and qual like '%SELECT auth.uid%'
  ) then raise exception 'academy progress policy is missing scalar auth.uid()'; end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'certificate_orders'
      and qual like '%SELECT auth.uid%'
  ) then raise exception 'certificate order policy is missing scalar auth.uid()'; end if;

  select exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'certificate_orders'
      and indexname = 'certificate_orders_user_id_idx'
  ) into index_exists;
  if not index_exists then raise exception 'certificate_orders.user_id index is missing'; end if;

  select relrowsecurity into rls_enabled from pg_class where oid = 'public.profiles'::regclass;
  if not rls_enabled then raise exception 'profiles RLS was disabled'; end if;
  select relrowsecurity into rls_enabled from pg_class where oid = 'public.academy_course_progress'::regclass;
  if not rls_enabled then raise exception 'academy_course_progress RLS was disabled'; end if;
  select relrowsecurity into rls_enabled from pg_class where oid = 'public.certificate_orders'::regclass;
  if not rls_enabled then raise exception 'certificate_orders RLS was disabled'; end if;
end $$;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
declare n integer;
begin
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'profile RLS returned %, expected 1', n; end if;
  select count(*) into n from public.academy_course_progress;
  if n <> 1 then raise exception 'academy RLS returned %, expected 1', n; end if;
  select count(*) into n from public.certificate_orders;
  if n <> 1 then raise exception 'certificate order RLS returned %, expected 1', n; end if;
  -- Neither the owner nor another user may be deleted through the profile API.
  delete from public.profiles where id = '11111111-1111-4111-8111-111111111111';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'owner profile deletion unexpectedly passed RLS'; end if;

  delete from public.profiles where id = '22222222-2222-4222-8222-222222222222';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'another user profile was visible to DELETE'; end if;

  -- UPDATE's USING clause must hide another owner's row.
  update public.profiles
     set id = '33333333-3333-4333-8333-333333333333'
   where id = '22222222-2222-4222-8222-222222222222';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'another user profile was visible to UPDATE'; end if;

  -- INSERT and changing ownership must fail the WITH CHECK predicate.
  begin
    insert into public.profiles(id) values ('33333333-3333-4333-8333-333333333333');
    raise exception 'insert for another user unexpectedly passed RLS';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.profiles
       set id = '33333333-3333-4333-8333-333333333333'
     where id = '11111111-1111-4111-8111-111111111111';
    raise exception 'changing profile ownership unexpectedly passed RLS';
  exception when insufficient_privilege then
    null;
  end;
end $$;
rollback;

select 'PASS: profile policies are narrow, non-duplicated and owner-scoped for INSERT/UPDATE/DELETE.' as result;
select 'PASS: academy/certificate policies use scalar auth.uid() and preserve owner isolation.' as result;
select 'PASS: certificate_orders.user_id index exists and all three tables retain RLS.' as result;
SQL
