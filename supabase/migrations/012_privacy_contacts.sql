-- Privacy of the contact details: a driver's phone number and plate number
-- stop travelling with every open trip. They are returned only to the other
-- party of an accepted match (and to an admin).
--
-- Run this file in the Supabase SQL editor after 011_marketplace.sql.
-- It is safe to run again: every statement either checks whether it has
-- already been done or replaces what it replaces.

-- ---------------------------------------------------------------------------
-- get_open_trips() no longer exposes the driver's phone or the plate number
--
-- Any signed-in user may call get_open_trips() to rank the open trucks for a
-- load. Before this migration it returned profiles.phone and
-- trucks.plate_number of every driver to that caller. The function now returns
-- only the fields a farmer needs to judge a truck before booking: the route,
-- the times, the capacity, the load types, the price, and the driver's name,
-- business name, home state, photo and short description. No phone number, no
-- plate number and no email.
--
-- The return type changes, so the old function is dropped and made again.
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
  accepted_load_count integer,
  driver_id uuid,
  driver_name text,
  driver_business_name text,
  driver_home_state text,
  driver_avatar_path text,
  driver_bio text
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
    ),
    p.id,
    p.full_name,
    p.business_name,
    p.home_state,
    p.avatar_path,
    p.bio
  from public.trips tp
  join public.trucks t on t.id = tp.truck_id
  join public.profiles p on p.id = t.owner_id
  where tp.status = 'open'
    and tp.departs_at > now()
  order by tp.departs_at asc;
$$;

revoke execute on function public.get_open_trips() from public;
grant execute on function public.get_open_trips() to authenticated;
grant execute on function public.get_open_trips() to service_role;

-- ---------------------------------------------------------------------------
-- get_trip_driver() keeps the phone and the plate for an accepted booking
--
-- The driver card is shown before booking (open truck) and on the shipment
-- page (accepted match). The name, photo and description stay available for
-- an open trip, so a farmer can still see who drives. The phone number and the
-- plate number are only returned when the caller is the farmer of the load or
-- the owner of the truck on an ACCEPTED match for that trip, or when the
-- caller is an admin. Everyone else gets null for those two fields.
--
-- The row is still only returned for an open trip, for a trip the caller is
-- part of through one of its matches, or to an admin, so the function keeps
-- the old visibility rule and adds the admin case.
-- ---------------------------------------------------------------------------

drop function if exists public.get_trip_driver(uuid);

create function public.get_trip_driver(p_trip_id uuid)
returns table (
  driver_id uuid,
  driver_name text,
  driver_phone text,
  driver_avatar_path text,
  driver_bio text,
  truck_plate text
)
language sql
stable
security definer
set search_path = public
as $$
  with visible as (
    select
      p.id,
      p.full_name,
      p.phone,
      p.avatar_path,
      p.bio,
      t.plate_number,
      (
        public.is_admin()
        or exists (
          select 1
          from public.matches m
          join public.loads l on l.id = m.load_id
          where m.trip_id = tp.id
            and m.status = 'accepted'
            and (l.farmer_id = auth.uid() or t.owner_id = auth.uid())
        )
      ) as can_see_private
    from public.trips tp
    join public.trucks t on t.id = tp.truck_id
    join public.profiles p on p.id = t.owner_id
    where tp.id = p_trip_id
      and (
        tp.status = 'open'
        or public.is_admin()
        or exists (
          select 1
          from public.matches m
          join public.loads l on l.id = m.load_id
          where m.trip_id = tp.id
            and (l.farmer_id = auth.uid() or t.owner_id = auth.uid())
        )
      )
  )
  select
    v.id,
    v.full_name,
    case when v.can_see_private then v.phone else null end,
    v.avatar_path,
    v.bio,
    case when v.can_see_private then v.plate_number else null end
  from visible v;
$$;

revoke execute on function public.get_trip_driver(uuid) from public;
grant execute on function public.get_trip_driver(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Direct table reads stay owner-only
--
-- A signed-in user must not be able to read another user's phone through
-- profiles, or another owner's plate number through trucks. The read policies
-- from 001_init.sql already limit both tables to the caller's own rows, and
-- 007_admin.sql adds a second read policy for the admins only. Those policies
-- are re-asserted here so this migration leaves the intended state behind; the
-- admin read policies are deliberately untouched.
-- ---------------------------------------------------------------------------

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own"
on public.profiles for select to authenticated
using (auth.uid() = id);

drop policy if exists "trucks read own" on public.trucks;
create policy "trucks read own"
on public.trucks for select to authenticated
using (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- The farmer's requests, with the truck capacity
--
-- The Requests page works out the system quote of every request it shows. The
-- page reads the farmer's own matches with PostgREST, but the trucks table is
-- readable only by its owner, so the capacity cannot be joined from the
-- browser. This function runs as the definer and returns the safe fields of a
-- request together with the truck capacity and the full-truck price. It never
-- returns a phone number, a plate number, an email or an owner id, and it only
-- returns the matches of the caller's own loads.
-- ---------------------------------------------------------------------------

drop function if exists public.farmer_requests();

create function public.farmer_requests()
returns table (
  id uuid,
  status text,
  initiated_by text,
  offered_price numeric,
  agreed_price numeric,
  created_at timestamptz,
  accepted_at timestamptz,
  load_id uuid,
  trip_id uuid,
  load_type_id text,
  weight_kg integer,
  load_origin text,
  load_destination text,
  load_deadline timestamptz,
  trip_origin text,
  trip_destination text,
  trip_via_states text[],
  trip_departs_at timestamptz,
  trip_full_truck_price numeric,
  truck_capacity_kg integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    m.id,
    m.status,
    coalesce(m.initiated_by, 'farmer'),
    m.offered_price,
    m.agreed_price,
    m.created_at,
    m.accepted_at,
    m.load_id,
    m.trip_id,
    l.load_type_id,
    l.weight_kg,
    l.origin,
    l.destination,
    l.deadline,
    tp.origin,
    tp.destination,
    tp.via_states,
    tp.departs_at,
    tp.full_truck_price,
    t.capacity_kg
  from public.matches m
  join public.loads l on l.id = m.load_id
  join public.trips tp on tp.id = m.trip_id
  join public.trucks t on t.id = tp.truck_id
  where l.farmer_id = auth.uid()
  order by m.created_at desc;
$$;

revoke execute on function public.farmer_requests() from public;
grant execute on function public.farmer_requests() to authenticated;
