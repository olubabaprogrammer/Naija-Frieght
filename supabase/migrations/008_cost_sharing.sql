-- Fair cost sharing: the price of a full truck and the share of it that every
-- load on the truck pays. Run this file in the Supabase SQL editor
-- (Dashboard -> SQL Editor -> New query) after 007_admin.sql.
--
-- The file is safe to run again: every statement either checks whether it has
-- already been done or replaces what it replaces.
--
-- WARNING: never run ALTER TABLE ... FORCE ROW LEVEL SECURITY on matches,
-- trips, loads or trucks. The RLS helpers rely on the table owner bypassing
-- RLS to break the cycle between the policies of those tables.

-- ---------------------------------------------------------------------------
-- Schema changes
-- ---------------------------------------------------------------------------

-- The price of the whole route with a completely full truck, in naira. A trip
-- without one keeps the old behaviour: the farmer offers a price and the
-- truck owner agrees it.
alter table public.trips
  add column if not exists full_truck_price numeric(12, 2);

alter table public.trips drop constraint if exists trips_full_truck_price_check;
alter table public.trips add constraint trips_full_truck_price_check
  check (full_truck_price is null or full_truck_price > 0);

-- A snapshot of how the price of a match was worked out, so a later change of
-- a price never rewrites the history of a shipment that was already agreed.
alter table public.matches
  add column if not exists price_breakdown jsonb;

-- ---------------------------------------------------------------------------
-- The price of a match
--
-- set_agreed_price() is security definer, so it can read the trip and the
-- truck. It takes the user from the request, checks that they own the truck
-- and refuses a price that is above the full-truck price of the trip.
-- ---------------------------------------------------------------------------

-- The old two-argument version is dropped: it could not store the breakdown
-- and it could not check the cap.
drop function if exists public.set_agreed_price(uuid, numeric);

create or replace function public.set_agreed_price(
  p_match_id uuid,
  p_agreed_price numeric,
  p_price_breakdown jsonb default null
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
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to agree a price.';
  end if;

  if p_agreed_price is null or p_agreed_price <= 0 then
    raise exception 'The agreed price must be more than zero.';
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
    raise exception 'Only the owner of the truck can agree the price.';
  end if;

  if v_match.status <> 'pending' then
    raise exception 'This request has already been %.', v_match.status;
  end if;

  -- A trip with a full-truck price has a ceiling: no load on it may pay more
  -- than the whole trip. A trip without one has no ceiling and keeps the old
  -- behaviour.
  if v_trip.full_truck_price is not null
     and p_agreed_price > v_trip.full_truck_price then
    raise exception 'The agreed price cannot be more than the full-truck price of %.',
      v_trip.full_truck_price;
  end if;

  update public.matches
    set agreed_price = p_agreed_price,
        price_breakdown = p_price_breakdown
    where id = p_match_id;

  return jsonb_build_object('match_id', p_match_id, 'agreed_price', p_agreed_price);
end;
$$;

revoke execute on function public.set_agreed_price(uuid, numeric, jsonb) from public;
grant execute on function public.set_agreed_price(uuid, numeric, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- The candidate trips of the farmers
--
-- get_open_trips() also returns the price of a full truck, the capacity of
-- the truck and the number of the loads that are already booked on the trip,
-- so the farmer can see the share of the price their own load would pay and
-- how full the truck already is. The return type of the function changed, so
-- the old one is dropped and made again.
-- ---------------------------------------------------------------------------

drop function if exists public.get_open_trips();

create function public.get_open_trips()
returns table (
  trip_id uuid,
  truck_id uuid,
  origin text,
  destination text,
  via_states text[],
  departs_at timestamptz,
  remaining_capacity_kg integer,
  truck_load_type_ids text[],
  accepted_load_type_ids text[],
  full_truck_price numeric,
  truck_capacity_kg integer,
  accepted_load_count integer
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
    ),
    tp.full_truck_price,
    t.capacity_kg,
    (
      select count(*)::integer
      from public.matches m
      where m.trip_id = tp.id and m.status = 'accepted'
    )
  from public.trips tp
  join public.trucks t on t.id = tp.truck_id
  where tp.status = 'open'
    and tp.departs_at > now()
  order by tp.departs_at asc;
$$;

revoke execute on function public.get_open_trips() from public;
grant execute on function public.get_open_trips() to authenticated;
grant execute on function public.get_open_trips() to service_role;

-- ---------------------------------------------------------------------------
-- Who may write what
--
-- The breakdown of a price is written by the database function, and only by
-- the truck owner that calls it. The farmers may not write one themselves, so
-- the table level insert privilege on matches is taken away and only the four
-- columns a request really needs are given back.
-- ---------------------------------------------------------------------------

revoke insert on public.matches from anon, authenticated;
grant insert (load_id, trip_id, offered_price, status) on public.matches to authenticated;
