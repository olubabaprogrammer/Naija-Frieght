-- Admin area: the admins table, the read policies for admins, the audit log of admin actions and the two functions the admin pages use.
-- Run this file in the Supabase SQL editor (Dashboard -> SQL Editor -> New query)
-- after 001_init.sql, 002_fix_rls.sql, 003_fix_rls_2.sql, 004_matching.sql,
-- 005_payments.sql and 006_shipments.sql.
--
-- The role of a user is never changed by this file: 'admin' is NOT a value of
-- profiles.role and the signup form and the signup metadata can never produce
-- an admin. An admin is a user that is written into the admins table, and the
-- only way to write there is this SQL editor.
--
-- WARNING: never run ALTER TABLE ... FORCE ROW LEVEL SECURITY on matches, trips,
-- loads or trucks. The RLS helpers rely on the table owner bypassing RLS to
-- break the cycle between the policies of those tables.

-- ---------------------------------------------------------------------------
-- The admins table
--
-- One row per admin. The row level security is on and there is no policy for
-- anon or authenticated at all, and every privilege is taken away from them,
-- so the only way to add an admin is the SQL editor:
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'you@example.com';
-- ---------------------------------------------------------------------------

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

revoke all privileges on table public.admins from anon;
revoke all privileges on table public.admins from authenticated;
grant all privileges on table public.admins to service_role;

-- ---------------------------------------------------------------------------
-- is_admin()
--
-- True when the signed-in user is in the admins table. It is a security
-- definer function, because the admins table is not readable by anybody: the
-- function runs as the owner of the table and looks at the row of the user
-- from the request, so a caller can never ask about another user.
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admins a
    where a.user_id = auth.uid()
  );
$$;

revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Read policies for the admins
--
-- An admin may read everything, but may not write anything through the API:
-- there is no insert, update or delete policy for the admins on these tables,
-- so the only writes are the ones the security definer functions do.
-- ---------------------------------------------------------------------------

grant select on table public.profiles to authenticated;
grant select on table public.trucks to authenticated;
grant select on table public.truck_load_types to authenticated;
grant select on table public.trips to authenticated;
grant select on table public.loads to authenticated;
grant select on table public.matches to authenticated;
grant select on table public.payments to authenticated;
grant select on table public.payment_events to authenticated;
grant select on table public.shipment_events to authenticated;

drop policy if exists "admins read profiles" on public.profiles;
create policy "admins read profiles" on public.profiles
  for select to authenticated
  using (public.is_admin());

drop policy if exists "admins read trucks" on public.trucks;
create policy "admins read trucks" on public.trucks
  for select to authenticated
  using (public.is_admin());

drop policy if exists "admins read truck_load_types" on public.truck_load_types;
create policy "admins read truck_load_types" on public.truck_load_types
  for select to authenticated
  using (public.is_admin());

drop policy if exists "admins read trips" on public.trips;
create policy "admins read trips" on public.trips
  for select to authenticated
  using (public.is_admin());

drop policy if exists "admins read loads" on public.loads;
create policy "admins read loads" on public.loads
  for select to authenticated
  using (public.is_admin());

drop policy if exists "admins read matches" on public.matches;
create policy "admins read matches" on public.matches
  for select to authenticated
  using (public.is_admin());

drop policy if exists "admins read payments" on public.payments;
create policy "admins read payments" on public.payments
  for select to authenticated
  using (public.is_admin());

drop policy if exists "admins read payment_events" on public.payment_events;
create policy "admins read payment_events" on public.payment_events
  for select to authenticated
  using (public.is_admin());

drop policy if exists "admins read shipment_events" on public.shipment_events;
create policy "admins read shipment_events" on public.shipment_events
  for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Audit of the profiles update policy
--
-- The policy of 001_init.sql was:
--
--   create policy "profiles update own" on public.profiles
--   for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
--
-- That policy only says WHICH row a user may update: their own. It says
-- nothing about WHICH COLUMNS, so a signed-in user could update their own
-- profiles.role (and profiles.created_at) as well. The role could not become
-- 'admin' -- the check constraint of the column does not allow that -- but a
-- farmer could still make themselves a truck owner, and the role is the thing
-- the whole access control is built on.
--
-- The fix is a column level grant: the table level update privilege is taken
-- away from the signed-in users and only the two columns a user is allowed to
-- change are given back. An update that touches profiles.role is refused by
-- Postgres with "permission denied for table profiles" before the row level
-- security is even looked at.
-- ---------------------------------------------------------------------------

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

revoke update on table public.profiles from anon;
revoke update on table public.profiles from authenticated;
grant update (full_name, phone) on table public.profiles to authenticated;

-- A user cannot create a profile for somebody else either.
revoke insert, delete on table public.profiles from anon;
revoke insert, delete on table public.profiles from authenticated;

-- ---------------------------------------------------------------------------
-- admin_actions
--
-- The audit log of the admin area. It is append only: the signed-in users
-- keep the select privilege (and only that) and the rows are written by the
-- functions below, which run as the owner of the table.
-- ---------------------------------------------------------------------------

create table if not exists public.admin_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  match_id uuid references public.matches (id) on delete set null,
  payment_id uuid references public.payments (id) on delete set null,
  note text not null,
  created_at timestamptz not null default now()
);

create index if not exists admin_actions_match_id_idx on public.admin_actions (match_id);
create index if not exists admin_actions_created_at_idx on public.admin_actions (created_at desc);

alter table public.admin_actions enable row level security;

revoke all privileges on table public.admin_actions from anon;
revoke all privileges on table public.admin_actions from authenticated;
grant select on table public.admin_actions to authenticated;
grant all privileges on table public.admin_actions to service_role;

drop policy if exists "admins read admin_actions" on public.admin_actions;
create policy "admins read admin_actions" on public.admin_actions
  for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- resolve_dispute()
--
-- An admin resolves a disputed payment. The money is either released to the
-- truck owner or refunded to the farmer, and the decision is written to
-- admin_actions in the same transaction.
-- ---------------------------------------------------------------------------

create or replace function public.resolve_dispute(
  p_match_id uuid,
  p_decision text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments%rowtype;
  v_decision text;
  v_payout_status text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to resolve a dispute.';
  end if;

  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'Only an admin can resolve a dispute.';
  end if;

  if p_match_id is null then
    raise exception 'No shipment was selected.';
  end if;

  v_decision := lower(btrim(coalesce(p_decision, '')));

  if v_decision not in ('release', 'refund') then
    raise exception 'The decision must be either release or refund.';
  end if;

  if p_note is null or btrim(p_note) = '' then
    raise exception 'Please write a short note about the decision.';
  end if;

  select * into v_payment
  from public.payments
  where match_id = p_match_id
  for update;

  if not found then
    raise exception 'This shipment has no payment yet, so there is nothing to resolve.';
  end if;

  if v_payment.payout_status <> 'disputed' then
    raise exception 'This payment is not disputed, so it cannot be resolved.';
  end if;

  if v_decision = 'release' then
    v_payout_status := 'released';

    update public.payments
    set payout_status = 'released', released_at = now()
    where id = v_payment.id;
  else
    v_payout_status := 'refunded';

    update public.payments
    set payout_status = 'refunded', released_at = null
    where id = v_payment.id;
  end if;

  insert into public.admin_actions (admin_id, action, match_id, payment_id, note)
  values (
    auth.uid(),
    'resolve_dispute_' || v_decision,
    p_match_id,
    v_payment.id,
    btrim(p_note)
  );

  return jsonb_build_object(
    'match_id', p_match_id,
    'payment_id', v_payment.id,
    'payout_status', v_payout_status
  );
end;
$$;

revoke execute on function public.resolve_dispute(uuid, text, text) from public;
grant execute on function public.resolve_dispute(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- admin_overview()
--
-- The numbers of the admin overview page: the users by role, the loads, trips
-- and matches by status, the shipments by the stage they are at and the money
-- in kobo. The money is in kobo, the smallest unit, so no rounding happens in
-- the database.
-- ---------------------------------------------------------------------------

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_users_by_role jsonb;
  v_loads_by_status jsonb;
  v_trips_by_status jsonb;
  v_matches_by_status jsonb;
  v_shipments_by_stage jsonb;
  v_payments_kobo jsonb;
  v_open_disputes integer;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to see the admin overview.';
  end if;

  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'Only an admin can see the admin overview.';
  end if;

  select coalesce(jsonb_object_agg(role, total), '{}'::jsonb)
  into v_users_by_role
  from (
    select p.role as role, count(*)::int as total
    from public.profiles p
    group by p.role
  ) s;

  select coalesce(jsonb_object_agg(status, total), '{}'::jsonb)
  into v_loads_by_status
  from (
    select status, count(*)::int as total
    from public.loads
    group by status
  ) s;

  select coalesce(jsonb_object_agg(status, total), '{}'::jsonb)
  into v_trips_by_status
  from (
    select status, count(*)::int as total
    from public.trips
    group by status
  ) s;

  select coalesce(jsonb_object_agg(status, total), '{}'::jsonb)
  into v_matches_by_status
  from (
    select status, count(*)::int as total
    from public.matches
    group by status
  ) s;

  -- The stage a shipment is at is the last event of its timeline. A shipment
  -- without any event is not counted: it has not started yet.
  select coalesce(jsonb_object_agg(stage, total), '{}'::jsonb)
  into v_shipments_by_stage
  from (
    select latest.stage as stage, count(*)::int as total
    from (
      select (
        select se.stage
        from public.shipment_events se
        where se.match_id = m.id
        order by se.created_at desc
        limit 1
      ) as stage
      from public.matches m
      where m.status in ('accepted', 'completed')
    ) latest
    where latest.stage is not null
    group by latest.stage
  ) s;

  select jsonb_build_object(
    'paid', coalesce((select sum(p.amount_kobo) from public.payments p where p.status = 'paid'), 0),
    'held', coalesce((select sum(p.amount_kobo) from public.payments p where p.status = 'paid' and p.payout_status = 'held'), 0),
    'released', coalesce((select sum(p.amount_kobo) from public.payments p where p.payout_status = 'released'), 0),
    'refunded', coalesce((select sum(p.amount_kobo) from public.payments p where p.payout_status = 'refunded'), 0),
    'disputed', coalesce((select sum(p.amount_kobo) from public.payments p where p.payout_status = 'disputed'), 0)
  ) into v_payments_kobo;

  select count(*)::int
  into v_open_disputes
  from public.payments
  where payout_status = 'disputed';

  return jsonb_build_object(
    'users_by_role', v_users_by_role,
    'loads_by_status', v_loads_by_status,
    'trips_by_status', v_trips_by_status,
    'matches_by_status', v_matches_by_status,
    'shipments_by_stage', v_shipments_by_stage,
    'payments_kobo', v_payments_kobo,
    'open_disputes', v_open_disputes
  );
end;
$$;

revoke execute on function public.admin_overview() from public;
grant execute on function public.admin_overview() to authenticated;
