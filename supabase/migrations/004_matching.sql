-- Matching engine support: via_states on trips, candidate trips for farmers,
-- accepting and declining match requests, and the RLS audit for matches.
-- Run this file in the Supabase SQL editor (Dashboard -> SQL Editor -> New query)
-- after 001_init.sql, 002_fix_rls.sql and 003_fix_rls_2.sql.

-- ---------------------------------------------------------------------------
-- Schema changes
-- ---------------------------------------------------------------------------

-- The states a trip passes through, in travel order (origin and destination
-- are not repeated in this list).
alter table public.trips
  add column if not exists via_states text[] not null default '{}';

-- A trip that has been filled to the last kilogram is 'full'. The old
-- constraint (open, in_progress, completed, cancelled) is replaced with the
-- same list plus 'full'.
alter table public.trips drop constraint if exists trips_status_check;
alter table public.trips add constraint trips_status_check
  check (status in ('open', 'full', 'in_progress', 'completed', 'cancelled'));

-- A request the truck owner turned down is 'declined' (the old constraint
-- only knew 'rejected').
alter table public.matches drop constraint if exists matches_status_check;
alter table public.matches add constraint matches_status_check
  check (status in ('pending', 'accepted', 'declined', 'rejected', 'completed', 'cancelled'));

-- The price the farmer offers for the trip (in naira).
alter table public.matches
  add column if not exists offered_price numeric(12, 2);

-- The old unique (load_id, trip_id) constraint stops the same truck being
-- asked for twice. A partial index instead lets a farmer ask again after the
-- owner declined the first request.
alter table public.matches drop constraint if exists matches_load_id_trip_id_key;
create unique index if not exists matches_live_load_trip_idx
  on public.matches (load_id, trip_id)
  where status in ('pending', 'accepted');

create index if not exists matches_trip_id_idx on public.matches (trip_id);
create index if not exists matches_load_id_idx on public.matches (load_id);

-- ---------------------------------------------------------------------------
-- RLS helper functions
--
-- These run as the owner of the tables (so they bypass RLS) and are used to
-- break the cycle between the policies of matches, trips and loads: a policy
-- on one table needs to look at another table whose policy looks back.
-- ---------------------------------------------------------------------------

-- The helper functions from 001_init.sql and 002_fix_rls.sql are replaced
-- here with the same logic but a pinned search_path, so they cannot be
-- pointed at another schema.
create or replace function public.is_trip_owner(p_trip_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.trips tp
    join public.trucks t on t.id = tp.truck_id
    where tp.id = p_trip_id and t.owner_id = p_user_id
  );
$$;

create or replace function public.is_load_owner(p_load_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.loads l
    where l.id = p_load_id and l.farmer_id = p_user_id
  );
$$;

create or replace function public.can_share_truck(p_type_a text, p_type_b text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_type_a = p_type_b
    or exists (
      select 1 from public.load_compatibility lc
      where (lc.type_a = p_type_a and lc.type_b = p_type_b)
         or (lc.type_a = p_type_b and lc.type_b = p_type_a)
    );
$$;

revoke execute on function public.is_trip_owner(uuid, uuid) from public;
grant execute on function public.is_trip_owner(uuid, uuid) to authenticated;
revoke execute on function public.is_load_owner(uuid, uuid) from public;
grant execute on function public.is_load_owner(uuid, uuid) to authenticated;
revoke execute on function public.can_share_truck(text, text) from public;
grant execute on function public.can_share_truck(text, text) to authenticated;

-- The helper functions from 001_init.sql take the user id as an argument, so
-- without a revoke they can be called with any id and answer questions about
-- other users. They stay callable by the roles that need them.
revoke execute on function public.is_truck_owner(uuid, uuid) from public;
grant execute on function public.is_truck_owner(uuid, uuid) to authenticated;
revoke execute on function public.is_match_participant(uuid, uuid) from public;
grant execute on function public.is_match_participant(uuid, uuid) to authenticated;

  -- True when the given user has a match on the given trip for one of their loads.
-- Any request counts here: the farmer asked for this trip, so they keep seeing
-- the route of the trips they requested, even after a request was declined.
--
-- An earlier version of this migration took the user id as an argument, which
-- let any caller ask about another user. The old signatures are dropped so
-- they cannot be called any more.
drop function if exists public.has_my_load_match(uuid, uuid);
drop function if exists public.can_read_load(uuid, uuid);

create or replace function public.has_my_load_match(p_trip_id uuid)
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
    where m.trip_id = p_trip_id and l.farmer_id = auth.uid()
  );
$$;

-- True when the given user owns the truck behind a match on the given load.
-- Only live requests count: a load belongs to its farmer, so the truck owner
-- loses access to it once the request is over.
create or replace function public.can_read_load(p_load_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.matches m
    join public.trips tp on tp.id = m.trip_id
    join public.trucks t on t.id = tp.truck_id
    where m.load_id = p_load_id
      and t.owner_id = auth.uid()
      and m.status in ('pending', 'accepted')
  );
$$;

revoke execute on function public.has_my_load_match(uuid) from public;
grant execute on function public.has_my_load_match(uuid) to authenticated;
revoke execute on function public.can_read_load(uuid) from public;
grant execute on function public.can_read_load(uuid) to authenticated;

-- True when the given user may ask for a match between the given load and the
-- given trip: the load has to be one of their own and still open, the trip
-- has to be open as well, the truck has to carry the load type and there has
-- to be enough space left on the trip.
create or replace function public.can_request_match(
  p_load_id uuid,
  p_trip_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.loads l
    join public.trips tp on tp.id = p_trip_id
    where l.id = p_load_id
      and l.farmer_id = auth.uid()
      and l.status = 'open'
      and tp.status = 'open'
      and tp.remaining_capacity_kg >= l.weight_kg
      and exists (
        select 1 from public.truck_load_types tlt
        where tlt.truck_id = tp.truck_id and tlt.load_type_id = l.load_type_id
      )
  );
$$;

revoke execute on function public.can_request_match(uuid, uuid) from public;
grant execute on function public.can_request_match(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Candidate trips for farmers
--
-- get_open_trips() is security definer so it can read the accepted matches of
-- a trip without exposing the owner of the truck: it returns only the route,
-- the times, the free space, the load types the truck may carry and the load
-- types already booked on the trip. No name, phone or plate number is returned.
-- ---------------------------------------------------------------------------

create or replace function public.get_open_trips()
returns table (
  trip_id uuid,
  truck_id uuid,
  origin text,
  destination text,
  via_states text[],
  departs_at timestamptz,
  remaining_capacity_kg integer,
  truck_load_type_ids text[],
  accepted_load_type_ids text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select
    tp.id,
    tp.truck_id,
    tp.origin,
    tp.destination,
    tp.via_states,
    tp.departs_at,
    tp.remaining_capacity_kg,
    coalesce(
      (
        select array_agg(tlt.load_type_id order by tlt.load_type_id)
        from public.truck_load_types tlt
        where tlt.truck_id = tp.truck_id
      ),
      '{}'::text[]
    ),
    coalesce(
      (
        select array_agg(distinct l.load_type_id)
        from public.matches m
        join public.loads l on l.id = m.load_id
        where m.trip_id = tp.id and m.status = 'accepted'
      ),
      '{}'::text[]
    )
  from public.trips tp
  where tp.status = 'open'
    and tp.departs_at > now()
  order by tp.departs_at asc;
$$;

revoke execute on function public.get_open_trips() from public;
grant execute on function public.get_open_trips() to authenticated;
grant execute on function public.get_open_trips() to service_role;

-- ---------------------------------------------------------------------------
-- Accepting a request
--
-- The caller has to own the truck behind the trip. The trip row is locked so
-- two owners cannot fill the same space at the same time, and every check is
-- repeated inside the lock.
-- ---------------------------------------------------------------------------

create or replace function public.accept_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_trip public.trips%rowtype;
  v_load public.loads%rowtype;
  v_owner uuid;
  v_remaining integer;
  v_booked text[];
  v_type text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to accept a request.';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'The request no longer exists.';
  end if;

  select * into v_trip from public.trips where id = v_match.trip_id for update;
  if not found then
    raise exception 'The trip for this request no longer exists.';
  end if;

  select owner_id into v_owner from public.trucks where id = v_trip.truck_id;
  if v_owner is distinct from auth.uid() then
    raise exception 'Only the owner of the truck can accept this request.';
  end if;

  if v_match.status <> 'pending' then
    raise exception 'This request has already been %.', v_match.status;
  end if;

  if v_trip.status <> 'open' then
    raise exception 'This trip is no longer open (%).', v_trip.status;
  end if;

  -- The load is locked as well, so the same load cannot be accepted onto two
  -- trips at the same time.
  select * into v_load from public.loads where id = v_match.load_id for update;
  if not found then
    raise exception 'The load for this request no longer exists.';
  end if;

  if v_load.status <> 'open' then
    raise exception 'This load is no longer open (%).', v_load.status;
  end if;

  if not exists (
    select 1 from public.truck_load_types tlt
    where tlt.truck_id = v_trip.truck_id and tlt.load_type_id = v_load.load_type_id
  ) then
    raise exception 'This truck does not carry loads of type %.', v_load.load_type_id;
  end if;

  if v_trip.remaining_capacity_kg < v_load.weight_kg then
    raise exception 'The truck does not have enough space left: % kg free, % kg needed.',
      v_trip.remaining_capacity_kg, v_load.weight_kg;
  end if;

  -- The load must be allowed to travel with everything already booked.
  select coalesce(array_agg(distinct l.load_type_id), '{}'::text[]) into v_booked
  from public.matches m
  join public.loads l on l.id = m.load_id
  where m.trip_id = v_trip.id and m.status = 'accepted';

  foreach v_type in array v_booked loop
    if not public.can_share_truck(v_load.load_type_id, v_type) then
      raise exception 'A load of type % is already booked on this truck and cannot travel with %.',
        v_type, v_load.load_type_id;
    end if;
  end loop;

  v_remaining := v_trip.remaining_capacity_kg - v_load.weight_kg;

  update public.matches
    set status = 'accepted',
        agreed_price = coalesce(agreed_price, offered_price)
    where id = p_match_id;

  update public.loads set status = 'matched' where id = v_match.load_id;

  update public.trips
    set remaining_capacity_kg = v_remaining,
        status = case when v_remaining = 0 then 'full' else v_trip.status end
    where id = v_trip.id;

  return jsonb_build_object(
    'match_id', p_match_id,
    'trip_id', v_trip.id,
    'load_id', v_match.load_id,
    'remaining_capacity_kg', v_remaining,
    'trip_status', case when v_remaining = 0 then 'full' else v_trip.status end
  );
end;
$$;

revoke execute on function public.accept_match(uuid) from public;
grant execute on function public.accept_match(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Declining a request
-- ---------------------------------------------------------------------------

create or replace function public.decline_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_trip public.trips%rowtype;
  v_owner uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to decline a request.';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'The request no longer exists.';
  end if;

  select * into v_trip from public.trips where id = v_match.trip_id;
  if not found then
    raise exception 'The trip for this request no longer exists.';
  end if;

  select owner_id into v_owner from public.trucks where id = v_trip.truck_id;
  if v_owner is distinct from auth.uid() then
    raise exception 'Only the owner of the truck can decline this request.';
  end if;

  if v_match.status <> 'pending' then
    raise exception 'This request has already been %.', v_match.status;
  end if;

  update public.matches set status = 'declined' where id = p_match_id;

  return jsonb_build_object('match_id', p_match_id, 'status', 'declined');
end;
$$;

revoke execute on function public.decline_match(uuid) from public;
grant execute on function public.decline_match(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security audit
--
-- Matches:
--   * a farmer may insert a match only for one of their own open loads, and
--     only for a trip that is still open;
--   * a farmer may read their own matches;
--   * a truck owner may read the matches on their own trips;
--   * a match may only be deleted while the request is pending or declined;
--   * there is no update policy: the status changes through accept_match()
--     and decline_match() only, so the checks in those functions cannot be
--     skipped.
-- Trips: the owner, a farmer who has a match on the trip, and every open trip
--   (kept for the trip list) may read a trip.
-- Loads: the farmer may read their own loads, and a truck owner may read the
--   loads that have been requested on their trips.
-- ---------------------------------------------------------------------------

drop policy if exists "matches insert participants" on public.matches;
create policy "matches insert own open load" on public.matches for insert to authenticated
  with check (
    status = 'pending'
    and public.can_request_match(load_id, trip_id)
  );

drop policy if exists "matches read participants" on public.matches;
create policy "matches read participants" on public.matches for select to authenticated
  using (
    public.is_load_owner(load_id, auth.uid())
    or public.is_trip_owner(trip_id, auth.uid())
  );

drop policy if exists "matches update participants" on public.matches;

-- There is no UPDATE policy on matches on purpose. The status of a match only
-- changes through accept_match() and decline_match(), which re-check the
-- ownership, the free space and the mixing rules. A policy that let the truck
-- owner update the row would let them mark a request as accepted without
-- those checks, and would let them re-point the match at another farmer's
-- load (which would then be readable through can_read_load).
revoke update on public.matches from anon, authenticated;

drop policy if exists "matches delete participants" on public.matches;
create policy "matches delete own" on public.matches for delete to authenticated
  using (
    status in ('pending', 'declined')
    and (
      public.is_load_owner(load_id, auth.uid())
      or public.is_trip_owner(trip_id, auth.uid())
    )
  );

-- The trips table itself carries no owner data (the owner, the name, the
-- phone and the plate number live in trucks and profiles, which stay
-- owner-only), so open trips stay readable. Farmers get the candidate trips
-- through get_open_trips(), which adds the load types of the truck and of the
-- loads already booked on the trip.
drop policy if exists "trips read own or open" on public.trips;
create policy "trips read own or open" on public.trips for select to authenticated
  using (
    status = 'open'
    or exists (select 1 from public.trucks t where t.id = trips.truck_id and t.owner_id = auth.uid())
    or public.has_my_load_match(id)
  );

drop policy if exists "loads read own" on public.loads;
create policy "loads read own" on public.loads for select to authenticated
  using (farmer_id = auth.uid() or public.can_read_load(id));
