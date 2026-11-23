-- Marketplace duplicate prevention: clean the duplicate open trips, loads and
-- plate numbers that were created before there was a rule, then add the unique
-- indexes that stop them coming back.
--
-- Run this file in the Supabase SQL editor after 012_privacy_contacts.sql.
-- It is safe to run again: every cleanup only touches rows that are still
-- duplicates, and every index is created only when no duplicate group is left.
--
-- If a duplicate OPEN trip group has more than one row with matches, the group
-- is left completely untouched and the unique index on trips is skipped with a
-- notice that lists the group. The same applies to duplicate OPEN loads. A
-- duplicate truck plate is only removed when the extra truck has no trips;
-- otherwise the plate index is skipped with a notice. Nothing is ever deleted
-- when it has a match or a trip.

-- ---------------------------------------------------------------------------
-- 1. Duplicate OPEN trips
--
-- A duplicate is the same truck, origin, destination, via_states and
-- departs_at. In each group keep the trip that has matches (otherwise the
-- earliest created one), then cancel only the other trips that have no
-- matches. A group with more than one matched trip is left alone.
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
  v_keeper uuid;
  v_with_matches integer;
  v_problems text := '';
begin
  for r in
    select truck_id, origin, destination, via_states, departs_at
    from public.trips
    where status = 'open'
    group by truck_id, origin, destination, via_states, departs_at
    having count(*) > 1
  loop
    select count(*) into v_with_matches
    from public.trips tp
    where tp.status = 'open'
      and tp.truck_id = r.truck_id
      and tp.origin = r.origin
      and tp.destination = r.destination
      and tp.via_states is not distinct from r.via_states
      and tp.departs_at = r.departs_at
      and exists (
        select 1 from public.matches m where m.trip_id = tp.id
      );

    if v_with_matches > 1 then
      v_problems := v_problems || E'\n  - ' || format(
        'truck %s: %s -> %s via %s at %s (%s trips with matches)',
        r.truck_id, r.origin, r.destination, r.via_states, r.departs_at,
        v_with_matches
      );
      continue;
    end if;

    select tp.id into v_keeper
    from public.trips tp
    where tp.status = 'open'
      and tp.truck_id = r.truck_id
      and tp.origin = r.origin
      and tp.destination = r.destination
      and tp.via_states is not distinct from r.via_states
      and tp.departs_at = r.departs_at
    order by
      case
        when exists (
          select 1 from public.matches m where m.trip_id = tp.id
        ) then 0
        else 1
      end,
      tp.created_at asc,
      tp.id asc
    limit 1;

    update public.trips tp
      set status = 'cancelled'
    where tp.status = 'open'
      and tp.truck_id = r.truck_id
      and tp.origin = r.origin
      and tp.destination = r.destination
      and tp.via_states is not distinct from r.via_states
      and tp.departs_at = r.departs_at
      and tp.id <> v_keeper
      and not exists (
        select 1 from public.matches m where m.trip_id = tp.id
      );
  end loop;

  if v_problems <> '' then
    raise notice
      'Duplicate OPEN trips left untouched because more than one trip in the group has matches:%',
      v_problems;
  end if;
end $$;

do $$
declare
  v_problems text;
begin
  select string_agg(
    format(
      'truck %s: %s -> %s via %s at %s (%s open rows)',
      d.truck_id, d.origin, d.destination, d.via_states, d.departs_at, d.n
    ),
    E'\n'
  )
  into v_problems
  from (
    select truck_id, origin, destination, via_states, departs_at,
           count(*) as n
    from public.trips
    where status = 'open'
    group by truck_id, origin, destination, via_states, departs_at
    having count(*) > 1
  ) d;

  if v_problems is null then
    execute
      'create unique index if not exists trips_open_route_unique_idx
         on public.trips (truck_id, origin, destination, via_states, departs_at)
         where status = ''open''';
    raise notice
      'Created trips_open_route_unique_idx: one OPEN trip per truck and route at a departure time.';
  else
    raise notice
      'SKIPPED trips_open_route_unique_idx. Duplicate OPEN trips remain; resolve the groups below and run this migration again:%',
      v_problems;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Duplicate OPEN loads
--
-- Same shape: the same farmer, type, weight, origin, destination and deadline.
-- Keep the load that has matches (otherwise the earliest created one), then
-- cancel only the other loads that have no matches.
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
  v_keeper uuid;
  v_with_matches integer;
  v_problems text := '';
begin
  for r in
    select farmer_id, load_type_id, weight_kg, origin, destination, deadline
    from public.loads
    where status = 'open'
    group by farmer_id, load_type_id, weight_kg, origin, destination, deadline
    having count(*) > 1
  loop
    select count(*) into v_with_matches
    from public.loads l
    where l.status = 'open'
      and l.farmer_id = r.farmer_id
      and l.load_type_id = r.load_type_id
      and l.weight_kg = r.weight_kg
      and l.origin = r.origin
      and l.destination = r.destination
      and l.deadline is not distinct from r.deadline
      and exists (
        select 1 from public.matches m where m.load_id = l.id
      );

    if v_with_matches > 1 then
      v_problems := v_problems || E'\n  - ' || format(
        'farmer %s: %s %s -> %s at %s kg, deadline %s (%s loads with matches)',
        r.farmer_id, r.load_type_id, r.origin, r.destination, r.weight_kg,
        r.deadline, v_with_matches
      );
      continue;
    end if;

    select l.id into v_keeper
    from public.loads l
    where l.status = 'open'
      and l.farmer_id = r.farmer_id
      and l.load_type_id = r.load_type_id
      and l.weight_kg = r.weight_kg
      and l.origin = r.origin
      and l.destination = r.destination
      and l.deadline is not distinct from r.deadline
    order by
      case
        when exists (
          select 1 from public.matches m where m.load_id = l.id
        ) then 0
        else 1
      end,
      l.created_at asc,
      l.id asc
    limit 1;

    update public.loads l
      set status = 'cancelled'
    where l.status = 'open'
      and l.farmer_id = r.farmer_id
      and l.load_type_id = r.load_type_id
      and l.weight_kg = r.weight_kg
      and l.origin = r.origin
      and l.destination = r.destination
      and l.deadline is not distinct from r.deadline
      and l.id <> v_keeper
      and not exists (
        select 1 from public.matches m where m.load_id = l.id
      );
  end loop;

  if v_problems <> '' then
    raise notice
      'Duplicate OPEN loads left untouched because more than one load in the group has matches:%',
      v_problems;
  end if;
end $$;

do $$
declare
  v_problems text;
begin
  select string_agg(
    format(
      'farmer %s: %s %s -> %s at %s kg, deadline %s (%s open rows)',
      d.farmer_id, d.load_type_id, d.origin, d.destination, d.weight_kg,
      d.deadline, d.n
    ),
    E'\n'
  )
  into v_problems
  from (
    select farmer_id, load_type_id, weight_kg, origin, destination, deadline,
           count(*) as n
    from public.loads
    where status = 'open'
    group by farmer_id, load_type_id, weight_kg, origin, destination, deadline
    having count(*) > 1
  ) d;

  if v_problems is null then
    execute
      'create unique index if not exists loads_open_duplicate_unique_idx
         on public.loads (
           farmer_id, load_type_id, weight_kg, origin, destination,
           coalesce(deadline, ''epoch''::timestamptz)
         )
         where status = ''open''';
    raise notice
      'Created loads_open_duplicate_unique_idx: one OPEN load per farmer, type, weight, route and deadline.';
  else
    raise notice
      'SKIPPED loads_open_duplicate_unique_idx. Duplicate OPEN loads remain; resolve the groups below and run this migration again:%',
      v_problems;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Duplicate truck plate numbers
--
-- The old unique constraint was case-sensitive and kept spaces, so "abc 123"
-- and "ABC 123 " could both exist. Keep the earliest truck of each normalized
-- plate. An extra truck is deleted only when it has no trips; a truck with a
-- trip is never deleted, and the index is skipped with a notice in that case.
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
  t record;
  v_problems text := '';
begin
  for r in
    select lower(btrim(plate_number)) as normalized_plate
    from public.trucks
    group by lower(btrim(plate_number))
    having count(*) > 1
  loop
    for t in
      select id, row_number() over (order by created_at asc, id asc) as position
      from public.trucks
      where lower(btrim(plate_number)) = r.normalized_plate
    loop
      if t.position = 1 then
        continue;
      end if;

      if exists (select 1 from public.trips where truck_id = t.id) then
        v_problems := v_problems || E'\n  - ' || format(
          'plate %s: truck %s has trips and was left in place',
          r.normalized_plate, t.id
        );
      else
        delete from public.trucks where id = t.id;
      end if;
    end loop;
  end loop;

  if v_problems <> '' then
    raise notice
      'Duplicate truck plates left untouched because the extra truck has trips:%',
      v_problems;
  end if;
end $$;

do $$
declare
  v_problems text;
begin
  select string_agg(
    format('plate %s (%s trucks)', d.normalized_plate, d.n),
    E'\n'
  )
  into v_problems
  from (
    select lower(btrim(plate_number)) as normalized_plate, count(*) as n
    from public.trucks
    group by lower(btrim(plate_number))
    having count(*) > 1
  ) d;

  if v_problems is null then
    execute
      'create unique index if not exists trucks_plate_normalized_unique_idx
         on public.trucks (lower(btrim(plate_number)))';
    raise notice
      'Created trucks_plate_normalized_unique_idx: one truck per plate number, ignoring case and surrounding spaces.';
  else
    raise notice
      'SKIPPED trucks_plate_normalized_unique_idx. Duplicate normalized plate numbers remain; resolve the groups below and run this migration again:%',
      v_problems;
  end if;
end $$;
