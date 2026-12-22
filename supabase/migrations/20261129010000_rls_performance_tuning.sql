-- Align RLS policies and indexes with the live Supabase performance advisor.
-- Keep owner scoping intact while avoiding per-row auth.uid() evaluation.

-- The operator-profile migration creates explicit SELECT/INSERT/UPDATE policies.
-- The later core-workspace migration added an overlapping ALL policy. Remove all
-- variants and recreate the narrow policy set so fresh and existing projects match.
drop policy if exists "Users manage their own profile" on public.profiles;
drop policy if exists "Profiles are readable by owner" on public.profiles;
drop policy if exists "Profiles are insertable by owner" on public.profiles;
drop policy if exists "Profiles are updatable by owner" on public.profiles;

create policy "Profiles are readable by owner"
  on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "Profiles are insertable by owner"
  on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Profiles are updatable by owner"
  on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Scalar subqueries let PostgreSQL evaluate auth.uid() once per statement.
drop policy if exists "Read own academy progress" on public.academy_course_progress;
create policy "Read own academy progress"
  on public.academy_course_progress
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Read own certificate orders" on public.certificate_orders;
create policy "Read own certificate orders"
  on public.certificate_orders
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Foreign-key deletes/updates and owner-scoped order queries need a leading user_id index.
create index if not exists certificate_orders_user_id_idx
  on public.certificate_orders(user_id);
