-- Shipment tracking: the stages a booked load goes through, the events that
-- record them and the functions that move a shipment forward.
-- Run this file in the Supabase SQL editor (Dashboard -> SQL Editor -> New query)
-- after 001_init.sql, 002_fix_rls.sql, 003_fix_rls_2.sql, 004_matching.sql
-- and 005_payments.sql.
--
-- WARNING: never run ALTER TABLE ... FORCE ROW LEVEL SECURITY on matches, trips,
-- loads or trucks. The RLS helpers rely on the table owner bypassing RLS to
-- break the cycle between the policies of those tables.

-- ---------------------------------------------------------------------------
-- Schema changesAdd an admin area to the freight app. Keep existing logic; database changes go
in supabase/migrations/007_admin.sql. One-line comment at the top of every new
file. Never print or log secret keys. Do not add 'admin' to the profiles role
check and do not let the signup form or signup metadata ever produce an admin.

1. DATABASE (007_admin.sql)
- admins (user_id uuid primary key references auth.users). RLS enabled with NO
  policies for anon/authenticated and all privileges revoked from them, so only
  the SQL editor can add an admin.
- is_admin() returns boolean: security definer, stable, set search_path =
  public, uses auth.uid(), revoke from public, grant execute to authenticated.
- Admin read policies (select only, using is_admin()) on profiles, trucks,
  trips, loads, matches, payments, payment_events, shipment_events and
  truck_load_types. Admins get no insert/update/delete rights through policies.
- Audit the existing profiles update policy: confirm a user can update only
  their own profile and cannot change the role column; fix it if not, and tell
  me what you found.
- admin_actions (id, admin_id, action text, match_id, payment_id, note text not
  null, created_at). RLS: select only for admins; no insert/update/delete for
  anyone through the API (revoke privileges). It is append-only.
- resolve_dispute(p_match_id uuid, p_decision text, p_note text): security
  definer, search_path public, auth.uid() not null guard, caller must be an
  admin, decision must be 'release' or 'refund', note must be non-empty, the
  payment must currently have payout_status 'disputed'. In one transaction: set
  payout_status to 'released' (set released_at) or 'refunded', and insert a
  row into admin_actions. Raise clear errors otherwise. Revoke from public,
  grant to authenticated.
- admin_overview(): security definer, admin-only, returns json with: users by
  role, loads by status, trips by status, matches by status, shipments by
  latest stage, and payment totals in kobo for paid, held, released, refunded
  and disputed.

2. PURE LOGIC (lib/admin/summary.ts): turn the admin_overview json into
display-ready numbers (naira formatting via the existing helper, percentages,
safe handling of missing keys), with vitest tests including empty data.

3. ACCESS CONTROL
- /admin and everything under it: only admins. Everyone else (including logged
  out users) is redirected, and the check must run on the server on every
  request, not only in the UI. The role redirect from /dashboard should send
  admins to /admin. Do not show admin links to anyone else.

4. PAGES (plain CSS, consistent with the existing style)
- /admin: overview cards (users, active shipments, money held, released,
  refunded, disputed) and a count of open disputes with a link.
- /admin/shipments: a table of all matches joined with load, route, farmer,
  truck owner, price, payment status, payout status and current stage; filter
  by payout status and stage using query params; search by payment reference;
  20 per page with next/previous.
- /admin/shipments/[matchId]: the full timeline (reuse the existing timeline
  component), both parties' names and phones, payment details, and, when the
  payout is 'disputed', the farmer's note and a resolution form: choose
  "Release to truck owner" or "Refund farmer", a required note, a two-step
  confirmation. After resolving, show the result.
- /admin/disputes: the queue of disputed payments, oldest first, each linking
  to its detail page.
- /admin/log: the audit log of admin actions, newest first.

5. ACTIONS (lib/actions/admin.ts): resolveDispute calling resolve_dispute with
the project's error handling.

Run npx tsc --noEmit, npm test and npm run build. Update PROJECT_STATE.md. Give
me the list of files created or changed and exactly what I must run in
Supabase, including the exact SQL to make a user an admin by email.
-- ---------------------------------------------------------------------------

-- The user who recorded the stage. It is set to null when the profile is
-- deleted, so the timeline of a shipment stays readable.
alter table public.shipment_events
  add column if not exists actor_id uuid references public.profiles (id) on delete set null;

-- Only these stages exist.
alter table public.shipment_events drop constraint if exists shipment_events_stage_check;
alter table public.shipment_events add constraint shipment_events_stage_check
  check (stage in ('picked_up', 'in_transit', 'arrived', 'delivered', 'disputed'));

-- A stage can only happen once for a match, so the timeline never repeats a
-- step.
alter table public.shipment_events drop constraint if exists shipment_events_match_id_stage_key;
alter table public.shipment_events add constraint shipment_events_match_id_stage_key
  unique (match_id, stage);

create index if not exists shipment_events_match_id_idx on public.shipment_events (match_id);

-- The money can be disputed now, so the payout check knows that state.
alter table public.payments drop constraint if exists payments_payout_status_check;
alter table public.payments add constraint payments_payout_status_check
  check (payout_status in ('held', 'released', 'refunded', 'disputed'));

-- When the truck owner accepted the request. The matches table only had the
-- moment the request was sent, and the timeline needs both.
alter table public.matches
  add column if not exists accepted_at timestamptz;

-- The timestamp is stamped by a trigger, so accept_match() from 004 does not
-- have to change.
create or replace function public.stamp_match_accepted_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'accepted'
    and old.status is distinct from 'accepted'
    and new.accepted_at is null
  then
    new.accepted_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists matches_stamp_accepted_at on public.matches;
create trigger matches_stamp_accepted_at
before update on public.matches
for each row execute function public.stamp_match_accepted_at();

-- ---------------------------------------------------------------------------
-- RLS helper functions
--
-- The old is_match_participant took the user id as an argument, so any
-- caller could ask about another user. It is replaced with a version that
-- takes the user from the request.
-- ---------------------------------------------------------------------------

drop policy if exists "shipment_events read participants" on public.shipment_events;
drop policy if exists "shipment_events insert participants" on public.shipment_events;
drop policy if exists "shipment_events update participants" on public.shipment_events;
drop policy if exists "shipment_events delete participants" on public.shipment_events;

drop function if exists public.is_match_participant(uuid, uuid);

-- True when the signed-in user is the farmer or the truck owner of the match.
create or replace function public.is_match_participant(p_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.matches m
    join public.loads l on l.id = m.load_id
    join public.trips tp on tp.id = m.trip_id
    join public.trucks t on t.id = tp.truck_id
    where m.id = p_match_id
      and (l.farmer_id = auth.uid() or t.owner_id = auth.uid())
  );
$$;

revoke execute on function public.is_match_participant(uuid) from public;
grant execute on function public.is_match_participant(uuid) to authenticated;

-- Which side of the match the signed-in user is on: 'farmer', 'truck_owner'
-- or null when the user is not part of the match at all.
create or replace function public.shipment_viewer_role(p_match_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (
      select 1
      from public.matches m
      join public.loads l on l.id = m.load_id
      where m.id = p_match_id and l.farmer_id = auth.uid()
    ) then 'farmer'
    when exists (
      select 1
      from public.matches m
      join public.trips tp on tp.id = m.trip_id
      join public.trucks t on t.id = tp.truck_id
      where m.id = p_match_id and t.owner_id = auth.uid()
    ) then 'truck_owner'
    else null
  end;
$$;

revoke execute on function public.shipment_viewer_role(uuid) from public;
grant execute on function public.shipment_viewer_role(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security of shipment_events
--
-- The events are written by the functions below only, so the signed-in users
-- get no insert, update or delete privilege at all. They may read the events
-- of the matches they are part of.
-- ---------------------------------------------------------------------------

revoke insert, update, delete, truncate on table public.shipment_events from anon, authenticated;
revoke all privileges on table public.shipment_events from anon;
grant select on table public.shipment_events to authenticated;

create policy "shipment_events read participants" on public.shipment_events
  for select to authenticated
  using (public.is_match_participant(match_id));

-- ---------------------------------------------------------------------------
-- Moving a shipment forward
--
-- The truck owner marks the load as picked up, then as in transit, then as
-- arrived. Each stage can only happen once and only in that order, and only
-- while the farmer's payment is safely held.
-- ---------------------------------------------------------------------------

create or replace function public.advance_shipment(
  p_match_id uuid,
  p_stage text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_trip public.trips%rowtype;
  v_owner uuid;
  v_payment public.payments%rowtype;
  v_stage text;
  v_expected text;
  v_expected_label text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to update the shipment.';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'This shipment no longer exists.';
  end if;

  select * into v_trip from public.trips where id = v_match.trip_id;
  if not found then
    raise exception 'The trip for this shipment no longer exists.';
  end if;

  select owner_id into v_owner from public.trucks where id = v_trip.truck_id;
  if v_owner is distinct from auth.uid() then
    raise exception 'Only the owner of the truck can update this shipment.';
  end if;

  if v_match.status <> 'accepted' then
    raise exception 'This load is not booked yet (%).', v_match.status;
  end if;

  -- A disputed shipment is frozen: nothing moves until it is sorted out.
  if exists (
    select 1 from public.shipment_events
    where match_id = p_match_id and stage = 'disputed'
  ) then
    raise exception 'This shipment is under review. The farmer reported a problem, so the shipment cannot move forward.';
  end if;

  select * into v_payment from public.payments where match_id = p_match_id;
  if not found then
    raise exception 'The farmer has not paid for this load yet.';
  end if;

  if v_payment.status <> 'paid' then
    raise exception 'The farmer has not paid for this load yet.';
  end if;

  if v_payment.payout_status <> 'held' then
    raise exception 'The payment for this load is not held (%), so the shipment cannot move forward.', v_payment.payout_status;
  end if;

  -- The stage that came last decides which stage may come next.
  select e.stage into v_stage
  from public.shipment_events e
  where e.match_id = p_match_id and e.stage <> 'disputed'
  order by e.created_at desc, e.id desc
  limit 1;

  v_expected := case
    when v_stage is null then 'picked_up'
    when v_stage = 'picked_up' then 'in_transit'
    when v_stage = 'in_transit' then 'arrived'
    else null
  end;

  v_expected_label := case v_expected
    when 'picked_up' then 'picked up'
    when 'in_transit' then 'in transit'
    when 'arrived' then 'arrived'
    else null
  end;

  if v_expected is null then
    raise exception 'This shipment has already been delivered.';
  end if;

  if p_stage is distinct from v_expected then
    raise exception 'The next stage of this shipment is % (%), not %.',
      v_expected, v_expected_label, coalesce(p_stage, 'nothing');
  end if;

  insert into public.shipment_events (match_id, stage, note, actor_id)
  values (p_match_id, p_stage, nullif(btrim(coalesce(p_note, '')), ''), auth.uid());

  return jsonb_build_object('match_id', p_match_id, 'stage', p_stage);
end;
$$;

revoke execute on function public.advance_shipment(uuid, text, text) from public;
grant execute on function public.advance_shipment(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Confirming the delivery
--
-- The farmer confirms that the load arrived. The 'delivered' event and the
-- release of the money happen in the same transaction, so the payment is
-- never released without a delivery event.
-- ---------------------------------------------------------------------------

create or replace function public.confirm_delivery(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_load public.loads%rowtype;
  v_payment public.payments%rowtype;
  v_stage text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to confirm the delivery.';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'This shipment no longer exists.';
  end if;

  select * into v_load from public.loads where id = v_match.load_id;
  if not found then
    raise exception 'The load for this shipment no longer exists.';
  end if;

  if v_load.farmer_id is distinct from auth.uid() then
    raise exception 'Only the farmer who owns this load can confirm the delivery.';
  end if;

  if exists (
    select 1 from public.shipment_events
    where match_id = p_match_id and stage = 'disputed'
  ) then
    raise exception 'This shipment is under review. The payment is disputed, so the delivery cannot be confirmed.';
  end if;

  select * into v_payment from public.payments where match_id = p_match_id;
  if not found then
    raise exception 'There is no payment for this load, so there is nothing to release.';
  end if;

  if v_payment.status <> 'paid' then
    raise exception 'The farmer has not paid for this load yet.';
  end if;

  if v_payment.payout_status <> 'held' then
    raise exception 'The payment for this load is not held (%), so it cannot be released.', v_payment.payout_status;
  end if;

  select e.stage into v_stage
  from public.shipment_events e
  where e.match_id = p_match_id and e.stage <> 'disputed'
  order by e.created_at desc, e.id desc
  limit 1;

  if v_stage is distinct from 'arrived' then
    raise exception 'The load has to arrive before the delivery can be confirmed.';
  end if;

  insert into public.shipment_events (match_id, stage, note, actor_id)
  values (p_match_id, 'delivered', null, auth.uid());

  update public.payments
    set payout_status = 'released', released_at = now()
    where match_id = p_match_id;

  return jsonb_build_object('match_id', p_match_id, 'stage', 'delivered');
end;
$$;

revoke execute on function public.confirm_delivery(uuid) from public;
grant execute on function public.confirm_delivery(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Reporting a problem
--
-- The farmer reports that something went wrong on the way. The money is then
-- disputed: it stays with the platform until the problem is sorted out and
-- the shipment is frozen.
-- ---------------------------------------------------------------------------

create or replace function public.report_problem(p_match_id uuid, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_load public.loads%rowtype;
  v_payment public.payments%rowtype;
  v_stage text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to report a problem.';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'This shipment no longer exists.';
  end if;

  select * into v_load from public.loads where id = v_match.load_id;
  if not found then
    raise exception 'The load for this shipment no longer exists.';
  end if;

  if v_load.farmer_id is distinct from auth.uid() then
    raise exception 'Only the farmer who owns this load can report a problem.';
  end if;

  if nullif(btrim(coalesce(p_note, '')), '') is null then
    raise exception 'Please describe the problem before sending it.';
  end if;

  if exists (
    select 1 from public.shipment_events
    where match_id = p_match_id and stage = 'disputed'
  ) then
    raise exception 'A problem has already been reported for this shipment.';
  end if;

  select * into v_payment from public.payments where match_id = p_match_id;
  if not found then
    raise exception 'There is no payment for this load, so there is nothing to dispute.';
  end if;

  -- The stage that came last decides whether a problem can be reported.
  select e.stage into v_stage
  from public.shipment_events e
  where e.match_id = p_match_id and e.stage <> 'disputed'
  order by e.created_at desc, e.id desc
  limit 1;

  if v_stage is null or v_stage not in ('picked_up', 'in_transit', 'arrived') then
    raise exception 'A problem can only be reported once the load has been picked up and before it is delivered.';
  end if;

  insert into public.shipment_events (match_id, stage, note, actor_id)
  values (p_match_id, 'disputed', btrim(p_note), auth.uid());

  update public.payments
    set payout_status = 'disputed'
    where match_id = p_match_id;

  return jsonb_build_object('match_id', p_match_id, 'stage', 'disputed');
end;
$$;

revoke execute on function public.report_problem(uuid, text) from public;
grant execute on function public.report_problem(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
--
-- The shipment page listens for new shipment events, so the events table is
-- published. The block below is safe to run more than once.
-- ---------------------------------------------------------------------------

alter table public.shipment_events replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'shipment_events'
    ) then
      execute 'alter publication supabase_realtime add table public.shipment_events';
    end if;
  end if;
end;
$$;
