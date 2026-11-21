-- Marketplace: the public boards of open trips and open loads, the two-way
-- offers (a driver offers a trip for a load, a farmer accepts or declines),
-- the shared booking rules and the safe counterparty contact.
--
-- Run this file in the Supabase SQL editor after 010_profile_and_vehicle_details.sql.
-- It is safe to run again: every statement either checks whether it has
-- already been done or replaces what it replaces.
--
-- WARNING: never run ALTER TABLE ... FORCE ROW LEVEL SECURITY on matches,
-- trips, loads or trucks. The RLS helpers rely on the table owner bypassing
-- RLS to break the cycle between the policies of those tables.

-- ---------------------------------------------------------------------------
-- Schema changes
-- ---------------------------------------------------------------------------

-- Who started the match. Every existing row was started by a farmer, so the
-- default keeps the old rows and the old farmer request flow unchanged.
alter table public.matches
  add column if not exists initiated_by text not null default 'farmer';

alter table public.matches drop constraint if exists matches_initiated_by_check;
alter table public.matches add constraint matches_initiated_by_check
  check (initiated_by in ('farmer', 'truck_owner'));

-- The boards sort and filter on these two columns. "Newest" needs a creation
-- time, which trips and loads did not have before.
alter table public.trips
  add column if not exists created_at timestamptz not null default now();

alter table public.loads
  add column if not exists created_at timestamptz not null default now();

create index if not exists trips_status_departs_at_idx
  on public.trips (status, departs_at);

create index if not exists loads_status_deadline_idx
  on public.loads (status, deadline);

-- ---------------------------------------------------------------------------
-- The board of open trips
--
-- board_trips() is security definer so it can read the truck, its load types
-- and its accepted matches without exposing the owner id. It returns the
-- owner's display name, business name, home state and avatar path, but never
-- the phone number, the plate number, the email or the owner id. The caller
-- only ever sees whether a trip is their own through is_mine.
--
-- p_load_type is text (not uuid), because load_types.id is text in this
-- project (fresh_produce, dry_grains, ...).
-- ---------------------------------------------------------------------------

drop function if exists public.board_trips(
  text, text, text, timestamptz, timestamptz, text, integer, integer, boolean
);

create function public.board_trips(
  p_origin text default null,
  p_destination text default null,
  p_load_type text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_sort text default 'soonest',
  p_limit integer default 12,
  p_offset integer default 0,
  p_mine boolean default false
)
returns table (
  trip_id uuid,
  origin text,
  destination text,
  via_states text[],
  departs_at timestamptz,
  remaining_capacity_kg integer,
  truck_capacity_kg integer,
  vehicle_type text,
  truck_load_type_ids text[],
  accepted_load_type_ids text[],
  full_truck_price numeric,
  accepted_load_count integer,
  created_at timestamptz,
  is_mine boolean,
  owner_name text,
  owner_business_name text,
  owner_home_state text,
  owner_avatar_path text,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sort text := lower(coalesce(nullif(btrim(p_sort), ''), 'soonest'));
  v_limit integer := least(greatest(coalesce(p_limit, 12), 1), 60);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_origin text := nullif(btrim(coalesce(p_origin, '')), '');
  v_destination text := nullif(btrim(coalesce(p_destination, '')), '');
  v_load_type text := nullif(btrim(coalesce(p_load_type, '')), '');
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to browse the marketplace.';
  end if;

  if v_sort not in ('soonest', 'newest') then
    v_sort := 'soonest';
  end if;

  return query
  with filtered as (
    select
      tp.id as trip_id,
      tp.origin,
      tp.destination,
      tp.via_states,
      tp.departs_at,
      tp.remaining_capacity_kg,
      t.capacity_kg as truck_capacity_kg,
      t.vehicle_type,
      coalesce(
        (
          select array_agg(tlt.load_type_id order by tlt.load_type_id)
          from public.truck_load_types tlt
          where tlt.truck_id = tp.truck_id
        ),
        '{}'::text[]
      ) as truck_load_type_ids,
      coalesce(
        (
          select array_agg(distinct l.load_type_id)
          from public.matches m
          join public.loads l on l.id = m.load_id
          where m.trip_id = tp.id and m.status = 'accepted'
        ),
        '{}'::text[]
      ) as accepted_load_type_ids,
      tp.full_truck_price,
      (
        select count(*)::integer
        from public.matches m
        where m.trip_id = tp.id and m.status = 'accepted'
      ) as accepted_load_count,
      tp.created_at,
      (t.owner_id = auth.uid()) as is_mine,
      p.full_name as owner_name,
      p.business_name as owner_business_name,
      p.home_state as owner_home_state,
      p.avatar_path as owner_avatar_path,
      count(*) over() as total_count
    from public.trips tp
    join public.trucks t on t.id = tp.truck_id
    join public.profiles p on p.id = t.owner_id
    where tp.status = 'open'
      and tp.departs_at > now()
      and tp.remaining_capacity_kg > 0
      and (
        v_origin is null
        or tp.origin = v_origin
        or v_origin = any(tp.via_states)
        or tp.destination = v_origin
      )
      and (
        v_destination is null
        or tp.destination = v_destination
        or v_destination = any(tp.via_states)
        or tp.origin = v_destination
      )
      and (
        v_load_type is null
        or exists (
          select 1 from public.truck_load_types tlt
          where tlt.truck_id = tp.truck_id
            and tlt.load_type_id = v_load_type
        )
      )
      and (p_from is null or tp.departs_at >= p_from)
      and (p_to is null or tp.departs_at <= p_to)
      and (not coalesce(p_mine, false) or t.owner_id = auth.uid())
  )
  select * from filtered f
  order by
    case when v_sort = 'newest' then f.created_at end desc,
    case when v_sort = 'newest' then f.trip_id end desc,
    case when v_sort = 'soonest' then f.departs_at end asc,
    f.trip_id asc
  limit v_limit offset v_offset;
end;
$$;

revoke execute on function public.board_trips(
  text, text, text, timestamptz, timestamptz, text, integer, integer, boolean
) from public;
grant execute on function public.board_trips(
  text, text, text, timestamptz, timestamptz, text, integer, integer, boolean
) to authenticated;

-- ---------------------------------------------------------------------------
-- The board of open loads
--
-- Same rules: only non-private fields of the farmer are returned (display
-- name, business name, home state, avatar path). Never the phone, the email
-- or the farmer id.
-- ---------------------------------------------------------------------------

drop function if exists public.board_loads(
  text, text, text, timestamptz, timestamptz, text, integer, integer, boolean
);

create function public.board_loads(
  p_origin text default null,
  p_destination text default null,
  p_load_type text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_sort text default 'soonest',
  p_limit integer default 12,
  p_offset integer default 0,
  p_mine boolean default false
)
returns table (
  load_id uuid,
  load_type_id text,
  weight_kg integer,
  origin text,
  destination text,
  deadline timestamptz,
  description text,
  created_at timestamptz,
  is_mine boolean,
  farmer_name text,
  farmer_business_name text,
  farmer_home_state text,
  farmer_avatar_path text,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sort text := lower(coalesce(nullif(btrim(p_sort), ''), 'soonest'));
  v_limit integer := least(greatest(coalesce(p_limit, 12), 1), 60);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_origin text := nullif(btrim(coalesce(p_origin, '')), '');
  v_destination text := nullif(btrim(coalesce(p_destination, '')), '');
  v_load_type text := nullif(btrim(coalesce(p_load_type, '')), '');
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to browse the marketplace.';
  end if;

  if v_sort not in ('soonest', 'newest', 'heaviest') then
    v_sort := 'soonest';
  end if;

  return query
  with filtered as (
    select
      l.id as load_id,
      l.load_type_id,
      l.weight_kg,
      l.origin,
      l.destination,
      l.deadline,
      left(coalesce(l.description, ''), 140) as description,
      l.created_at,
      (l.farmer_id = auth.uid()) as is_mine,
      p.full_name as farmer_name,
      p.business_name as farmer_business_name,
      p.home_state as farmer_home_state,
      p.avatar_path as farmer_avatar_path,
      count(*) over() as total_count
    from public.loads l
    join public.profiles p on p.id = l.farmer_id
    where l.status = 'open'
      and l.deadline is not null
      and l.deadline > now()
      and (
        v_origin is null
        or l.origin = v_origin
        or l.destination = v_origin
      )
      and (
        v_destination is null
        or l.destination = v_destination
        or l.origin = v_destination
      )
      and (v_load_type is null or l.load_type_id = v_load_type)
      and (p_from is null or l.deadline >= p_from)
      and (p_to is null or l.deadline <= p_to)
      and (not coalesce(p_mine, false) or l.farmer_id = auth.uid())
  )
  select * from filtered f
  order by
    case when v_sort = 'heaviest' then f.weight_kg end desc,
    case when v_sort = 'newest' then f.created_at end desc,
    case when v_sort = 'newest' then f.load_id end desc,
    case when v_sort = 'soonest' then f.deadline end asc,
    f.load_id asc
  limit v_limit offset v_offset;
end;
$$;

revoke execute on function public.board_loads(
  text, text, text, timestamptz, timestamptz, text, integer, integer, boolean
) from public;
grant execute on function public.board_loads(
  text, text, text, timestamptz, timestamptz, text, integer, integer, boolean
) to authenticated;

-- ---------------------------------------------------------------------------
-- One trip and one load for the detail pages
--
-- Same safe fields as the boards, with the full description for a load. Only
-- an open trip in the future and an open load with a future deadline are
-- returned.
-- ---------------------------------------------------------------------------

drop function if exists public.marketplace_trip_detail(uuid);

create function public.marketplace_trip_detail(p_trip_id uuid)
returns table (
  trip_id uuid,
  origin text,
  destination text,
  via_states text[],
  departs_at timestamptz,
  remaining_capacity_kg integer,
  truck_capacity_kg integer,
  vehicle_type text,
  truck_load_type_ids text[],
  accepted_load_type_ids text[],
  full_truck_price numeric,
  accepted_load_count integer,
  created_at timestamptz,
  is_mine boolean,
  owner_name text,
  owner_business_name text,
  owner_home_state text,
  owner_avatar_path text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    tp.id,
    tp.origin,
    tp.destination,
    tp.via_states,
    tp.departs_at,
    tp.remaining_capacity_kg,
    t.capacity_kg,
    t.vehicle_type,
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
    ),
    tp.full_truck_price,
    (
      select count(*)::integer
      from public.matches m
      where m.trip_id = tp.id and m.status = 'accepted'
    ),
    tp.created_at,
    (t.owner_id = auth.uid()),
    p.full_name,
    p.business_name,
    p.home_state,
    p.avatar_path
  from public.trips tp
  join public.trucks t on t.id = tp.truck_id
  join public.profiles p on p.id = t.owner_id
  where tp.id = p_trip_id
    and tp.status = 'open'
    and tp.departs_at > now()
    and auth.uid() is not null;
$$;

revoke execute on function public.marketplace_trip_detail(uuid) from public;
grant execute on function public.marketplace_trip_detail(uuid) to authenticated;

drop function if exists public.marketplace_load_detail(uuid);

create function public.marketplace_load_detail(p_load_id uuid)
returns table (
  load_id uuid,
  load_type_id text,
  weight_kg integer,
  origin text,
  destination text,
  deadline timestamptz,
  description text,
  created_at timestamptz,
  is_mine boolean,
  farmer_name text,
  farmer_business_name text,
  farmer_home_state text,
  farmer_avatar_path text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    l.id,
    l.load_type_id,
    l.weight_kg,
    l.origin,
    l.destination,
    l.deadline,
    l.description,
    l.created_at,
    (l.farmer_id = auth.uid()),
    p.full_name,
    p.business_name,
    p.home_state,
    p.avatar_path
  from public.loads l
  join public.profiles p on p.id = l.farmer_id
  where l.id = p_load_id
    and l.status = 'open'
    and l.deadline is not null
    and l.deadline > now()
    and auth.uid() is not null;
$$;

revoke execute on function public.marketplace_load_detail(uuid) from public;
grant execute on function public.marketplace_load_detail(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The shared booking rules
--
-- book_pending_match() is the one place that accepts a match. Both
-- accept_match() (the truck owner accepts a farmer's request) and
-- accept_offer() (the farmer accepts a driver's offer) call it, so the two
-- paths can never drift apart.
--
-- It locks the match, the trip and the load, re-checks that both are still
-- open, that the truck carries the load type, that there is enough space and
-- that the load may share the truck with everything already booked, then
-- writes the accepted status and adjusts the remaining capacity.
--
-- Route and deadline are deliberately not checked here: they are the owner's
-- decision, and the marketplace shows them as fit information, not as a
-- database rule.
-- ---------------------------------------------------------------------------

drop function if exists public.book_pending_match(uuid);

create function public.book_pending_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_trip public.trips%rowtype;
  v_load public.loads%rowtype;
  v_remaining integer;
  v_booked text[];
  v_type text;
  v_price numeric;
begin
  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'The request no longer exists.';
  end if;

  if v_match.status <> 'pending' then
    raise exception 'This request has already been %.', v_match.status;
  end if;

  select * into v_trip from public.trips where id = v_match.trip_id for update;
  if not found then
    raise exception 'The trip for this request no longer exists.';
  end if;

  if v_trip.status <> 'open' then
    raise exception 'This trip is no longer open (%).', v_trip.status;
  end if;

  select * into v_load from public.loads where id = v_match.load_id for update;
  if not found then
    raise exception 'The load for this request no longer exists.';
  end if;

  if v_load.status <> 'open' then
    raise exception 'This load is no longer open (%).', v_load.status;
  end if;

  if not exists (
    select 1 from public.truck_load_types tlt
    where tlt.truck_id = v_trip.truck_id
      and tlt.load_type_id = v_load.load_type_id
  ) then
    raise exception 'This truck does not carry loads of type %.', v_load.load_type_id;
  end if;

  if v_trip.remaining_capacity_kg < v_load.weight_kg then
    raise exception 'The truck does not have enough space left: % kg free, % kg needed.',
      v_trip.remaining_capacity_kg, v_load.weight_kg;
  end if;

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
  v_price := coalesce(v_match.agreed_price, v_match.offered_price);

  update public.matches
    set status = 'accepted',
        agreed_price = v_price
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

revoke execute on function public.book_pending_match(uuid) from public;
revoke execute on function public.book_pending_match(uuid) from anon;
revoke execute on function public.book_pending_match(uuid) from authenticated;

-- ---------------------------------------------------------------------------
-- Accepting a farmer's request (the truck owner)
--
-- The caller checks stay here; the booking checks are in book_pending_match().
-- A driver cannot use this function to accept their own offer.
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
  v_owner uuid;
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

  if v_match.initiated_by = 'truck_owner' then
    raise exception 'This is an offer you sent. The farmer accepts or declines it.';
  end if;

  return public.book_pending_match(p_match_id);
end;
$$;

revoke execute on function public.accept_match(uuid) from public;
grant execute on function public.accept_match(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Offering a trip for a load (the truck owner)
--
-- The owner may offer one of their open, future trips for an open load. The
-- price is typed or comes from the system quote: it must be more than zero
-- and never above the full-truck price of the trip when the trip has one.
-- ---------------------------------------------------------------------------

drop function if exists public.offer_trip_for_load(uuid, uuid, numeric, jsonb);

create function public.offer_trip_for_load(
  p_trip_id uuid,
  p_load_id uuid,
  p_price numeric,
  p_breakdown jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips%rowtype;
  v_load public.loads%rowtype;
  v_owner uuid;
  v_match_id uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to offer a trip.';
  end if;

  if p_price is null or p_price <= 0 then
    raise exception 'The offered price must be more than zero.';
  end if;

  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found then
    raise exception 'That trip no longer exists.';
  end if;

  select owner_id into v_owner from public.trucks where id = v_trip.truck_id;
  if v_owner is distinct from auth.uid() then
    raise exception 'Only the owner of the truck can offer this trip.';
  end if;

  if v_trip.status <> 'open' or v_trip.departs_at <= now() then
    raise exception 'This trip is not open for offers.';
  end if;

  if v_trip.full_truck_price is not null and p_price > v_trip.full_truck_price then
    raise exception 'The offered price cannot be more than the full-truck price of %.',
      v_trip.full_truck_price;
  end if;

  select * into v_load from public.loads where id = p_load_id for update;
  if not found then
    raise exception 'That load no longer exists.';
  end if;

  if v_load.status <> 'open' then
    raise exception 'This load is no longer open (%).', v_load.status;
  end if;

  if exists (
    select 1 from public.matches m
    where m.load_id = p_load_id
      and m.trip_id = p_trip_id
      and m.status in ('pending', 'accepted')
  ) then
    raise exception 'There is already a live request or offer for this load on this trip.';
  end if;

  insert into public.matches (
    load_id,
    trip_id,
    offered_price,
    status,
    initiated_by,
    price_breakdown
  )
  values (
    p_load_id,
    p_trip_id,
    p_price,
    'pending',
    'truck_owner',
    p_breakdown
  )
  returning id into v_match_id;

  return jsonb_build_object(
    'match_id', v_match_id,
    'status', 'pending',
    'initiated_by', 'truck_owner',
    'offered_price', p_price
  );
end;
$$;

revoke execute on function public.offer_trip_for_load(uuid, uuid, numeric, jsonb) from public;
grant execute on function public.offer_trip_for_load(uuid, uuid, numeric, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Accepting and declining a driver's offer (the farmer)
-- ---------------------------------------------------------------------------

drop function if exists public.accept_offer(uuid);

create function public.accept_offer(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_farmer uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to accept an offer.';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'The offer no longer exists.';
  end if;

  select l.farmer_id into v_farmer
  from public.loads l
  where l.id = v_match.load_id;

  if v_farmer is distinct from auth.uid() then
    raise exception 'Only the farmer who owns this load can accept the offer.';
  end if;

  if v_match.status <> 'pending' then
    raise exception 'This offer has already been %.', v_match.status;
  end if;

  if v_match.initiated_by is distinct from 'truck_owner' then
    raise exception 'This is not an offer from a driver.';
  end if;

  if v_match.offered_price is null or v_match.offered_price <= 0 then
    raise exception 'This offer has no price.';
  end if;

  -- The agreed price of an offer is the price the driver offered. The shared
  -- booking function then re-checks the truck and the space.
  update public.matches
    set agreed_price = v_match.offered_price
    where id = p_match_id;

  return public.book_pending_match(p_match_id);
end;
$$;

revoke execute on function public.accept_offer(uuid) from public;
grant execute on function public.accept_offer(uuid) to authenticated;

drop function if exists public.decline_offer(uuid);

create function public.decline_offer(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_farmer uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to decline an offer.';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'The offer no longer exists.';
  end if;

  select l.farmer_id into v_farmer
  from public.loads l
  where l.id = v_match.load_id;

  if v_farmer is distinct from auth.uid() then
    raise exception 'Only the farmer who owns this load can decline the offer.';
  end if;

  if v_match.status <> 'pending' then
    raise exception 'This offer has already been %.', v_match.status;
  end if;

  if v_match.initiated_by is distinct from 'truck_owner' then
    raise exception 'This is not an offer from a driver.';
  end if;

  update public.matches set status = 'declined' where id = p_match_id;

  return jsonb_build_object('match_id', p_match_id, 'status', 'declined');
end;
$$;

revoke execute on function public.decline_offer(uuid) from public;
grant execute on function public.decline_offer(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The other party's contact details
--
-- Returns the name and the phone of the other party of an accepted match, and
-- nothing at all when the caller is not part of that match or the match is
-- not accepted yet. This is how a truck owner learns how to call the farmer,
-- and how the farmer can reach the driver, after they are committed.
-- ---------------------------------------------------------------------------

drop function if exists public.counterparty_contact(uuid);

create function public.counterparty_contact(p_match_id uuid)
returns table (contact_name text, contact_phone text)
language sql
stable
security definer
set search_path = public
as $$
  with matched as (
    select
      m.id,
      m.status,
      l.farmer_id,
      t.owner_id
    from public.matches m
    join public.loads l on l.id = m.load_id
    join public.trips tp on tp.id = m.trip_id
    join public.trucks t on t.id = tp.truck_id
    where m.id = p_match_id
      and m.status = 'accepted'
      and auth.uid() in (l.farmer_id, t.owner_id)
  )
  select p.full_name, p.phone
  from matched m
  join public.profiles p
    on p.id = case
      when m.farmer_id = auth.uid() then m.owner_id
      else m.farmer_id
    end;
$$;

revoke execute on function public.counterparty_contact(uuid) from public;
grant execute on function public.counterparty_contact(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Who may write what
--
-- The marketplace lets a farmer ask for a truck even when the fit warns them
-- about the capacity, the load type, the route or the deadline. The hard
-- checks happen when the request is accepted, in book_pending_match(), which
-- both sides go through. The insert policy therefore only checks that the
-- farmer owns an open load and that the trip is open and in the future.
-- ---------------------------------------------------------------------------

drop policy if exists "matches insert own open load" on public.matches;
create policy "matches insert own open load" on public.matches for insert to authenticated
  with check (
    status = 'pending'
    and public.is_load_owner(load_id, auth.uid())
    and exists (
      select 1 from public.trips tp
      where tp.id = trip_id
        and tp.status = 'open'
        and tp.departs_at > now()
    )
  );

-- The farmer keeps the right to insert the four columns of a request. The
-- initiated_by column is never writable from the browser: the default keeps
-- a farmer's request as 'farmer', and a driver's offer is written by
-- offer_trip_for_load() only.
revoke insert on public.matches from anon, authenticated;
grant insert (load_id, trip_id, offered_price, status) on public.matches to authenticated;
