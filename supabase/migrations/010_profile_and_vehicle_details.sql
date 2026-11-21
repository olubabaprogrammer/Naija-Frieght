-- Editable profile details and vehicle details: the new profile columns, the
-- new truck columns and the two security definer functions behind the Edit
-- profile modal.
--
-- Run this file in the Supabase SQL editor after 009_avatars.sql. It is safe
-- to run again: every statement either checks whether it has already been done
-- or replaces what it replaces.
--
-- WARNING: never run ALTER TABLE ... FORCE ROW LEVEL SECURITY on matches,
-- trips, loads or trucks. The RLS helpers rely on the table owner bypassing
-- RLS to break the cycle between the policies of those tables.

-- ---------------------------------------------------------------------------
-- Profiles: the farm / company details and the short bio
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists business_name text;

alter table public.profiles
  add column if not exists home_state text;

alter table public.profiles
  add column if not exists bio text;

-- The home state must be one of the states the app offers. Existing rows are
-- null, so the constraint can be added without rewriting any data. NOT VALID
-- keeps the migration safe to re-run even if an older row was written by hand.
alter table public.profiles drop constraint if exists profiles_home_state_check;
alter table public.profiles add constraint profiles_home_state_check
  check (
    home_state is null
    or home_state in (
      'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa',
      'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti',
      'Enugu', 'FCT - Abuja', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano',
      'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger',
      'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
      'Taraba', 'Yobe', 'Zamfara'
    )
  ) not valid;

-- The bio is 200 characters at most. NOT VALID means the migration never
-- fails on a longer bio that an earlier version allowed; every new write is
-- still checked.
alter table public.profiles drop constraint if exists profiles_bio_length_check;
alter table public.profiles add constraint profiles_bio_length_check
  check (bio is null or char_length(bio) <= 200) not valid;

-- The signed-in users may update their own name, phone, photo path, business
-- name, home state and bio. The role is deliberately left out, so it stays
-- non-updatable.
revoke update on table public.profiles from anon;
revoke update on table public.profiles from authenticated;
grant update (full_name, phone, avatar_path, business_name, home_state, bio)
  on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Trucks: the type, the make and model and the year
-- ---------------------------------------------------------------------------

alter table public.trucks
  add column if not exists vehicle_type text;

alter table public.trucks
  add column if not exists make_model text;

alter table public.trucks
  add column if not exists year integer;

alter table public.trucks drop constraint if exists trucks_vehicle_type_check;
alter table public.trucks add constraint trucks_vehicle_type_check
  check (
    vehicle_type is null
    or vehicle_type in (
      'pickup', 'box_truck', 'flatbed', 'tipper', 'refrigerated',
      'livestock_carrier', 'other'
    )
  ) not valid;

alter table public.trucks drop constraint if exists trucks_year_check;
alter table public.trucks add constraint trucks_year_check
  check (year is null or (year between 1980 and 2100)) not valid;

-- ---------------------------------------------------------------------------
-- update_truck_details()
--
-- The truck owner edits one of their own trucks. In one transaction the
-- function checks the ownership, refuses the changes a shipment in progress
-- does not allow, refuses a capacity below what is already booked on an
-- upcoming trip, refuses removing a load type that is already booked, adjusts
-- the free space of the open trips by the capacity difference and replaces the
-- load types.
--
-- load_types.id is text in this project (fresh_produce, dry_grains, ...), so
-- the last argument is text[] and not uuid[]: a uuid[] could never hold the
-- real ids without changing every existing row and query.
-- ---------------------------------------------------------------------------

create or replace function public.update_truck_details(
  p_truck_id uuid,
  p_plate text,
  p_capacity_kg numeric,
  p_vehicle_type text,
  p_make_model text,
  p_year integer,
  p_load_type_ids text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_old_plate text;
  v_old_capacity integer;
  v_plate text;
  v_capacity integer;
  v_vehicle_type text;
  v_make_model text;
  v_new_types text[];
  v_current_types text[];
  v_locked_types text[];
  v_removed_types text[];
  v_booked integer;
  v_in_progress boolean;
  v_capacity_diff integer;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to edit a truck.';
  end if;

  if p_truck_id is null then
    raise exception 'No truck was selected.';
  end if;

  select t.owner_id, t.plate_number, t.capacity_kg
  into v_owner, v_old_plate, v_old_capacity
  from public.trucks t
  where t.id = p_truck_id
  for update;

  if not found then
    raise exception 'That truck was not found.';
  end if;

  if v_owner is distinct from auth.uid() then
    raise exception 'Only the owner of the truck can edit it.';
  end if;

  v_plate := upper(btrim(coalesce(p_plate, '')));

  if v_plate !~ '^[A-Z0-9 -]{5,12}$' then
    raise exception 'The plate number must be 5 to 12 letters, digits, spaces or dashes.';
  end if;

  if p_capacity_kg is null
     or p_capacity_kg <= 0
     or p_capacity_kg > 60000 then
    raise exception 'The capacity must be a number of kilograms between 1 and 60000.';
  end if;

  v_capacity := round(p_capacity_kg)::integer;

  v_vehicle_type := nullif(btrim(coalesce(p_vehicle_type, '')), '');

  if v_vehicle_type is not null
     and v_vehicle_type not in (
       'pickup', 'box_truck', 'flatbed', 'tipper', 'refrigerated',
       'livestock_carrier', 'other'
     ) then
    raise exception 'Choose a vehicle type from the list.';
  end if;

  if p_year is not null and (p_year < 1980 or p_year > 2100) then
    raise exception 'The year must be between 1980 and 2100.';
  end if;

  v_make_model := nullif(btrim(coalesce(p_make_model, '')), '');

  select array_agg(distinct wanted.id order by wanted.id)
  into v_new_types
  from unnest(coalesce(p_load_type_ids, '{}')) as wanted(id);

  if v_new_types is null or array_length(v_new_types, 1) is null then
    raise exception 'Choose at least one load type the truck can carry.';
  end if;

  if exists (
    select 1
    from unnest(v_new_types) as wanted(id)
    where not exists (
      select 1 from public.load_types lt where lt.id = wanted.id
    )
  ) then
    raise exception 'One of the selected load types does not exist.';
  end if;

  if exists (
    select 1
    from public.trucks t
    where t.plate_number = v_plate
      and t.id <> p_truck_id
  ) then
    raise exception 'Another truck already uses the plate number %.', v_plate;
  end if;

  select coalesce(array_agg(tlt.load_type_id order by tlt.load_type_id), '{}')
  into v_current_types
  from public.truck_load_types tlt
  where tlt.truck_id = p_truck_id;

  -- A paid shipment whose latest stage is picked up, in transit or arrived is
  -- still on the road. Its plate, capacity and load types are locked.
  select exists (
    select 1
    from public.matches m
    join public.trips tp on tp.id = m.trip_id
    join public.payments p on p.match_id = m.id
    where tp.truck_id = p_truck_id
      and m.status = 'accepted'
      and p.status = 'paid'
      and coalesce(
        (
          select se.stage
          from public.shipment_events se
          where se.match_id = m.id
          order by se.created_at desc, se.id desc
          limit 1
        ),
        ''
      ) in ('picked_up', 'in_transit', 'arrived')
  )
  into v_in_progress;

  if v_in_progress then
    if v_plate <> v_old_plate then
      raise exception 'This truck has a shipment in progress, so its plate number cannot change until it is delivered.';
    end if;

    if v_capacity <> v_old_capacity then
      raise exception 'This truck has a shipment in progress, so its capacity cannot change until it is delivered.';
    end if;

    if v_current_types is distinct from v_new_types then
      raise exception 'This truck has a shipment in progress, so its load types cannot change until it is delivered.';
    end if;
  end if;

  select coalesce(max(booked), 0)
  into v_booked
  from (
    select tp.id, coalesce(sum(l.weight_kg), 0) as booked
    from public.trips tp
    left join public.matches m
      on m.trip_id = tp.id and m.status = 'accepted'
    left join public.loads l on l.id = m.load_id
    where tp.truck_id = p_truck_id
      and tp.status in ('open', 'full')
      and tp.departs_at > now()
    group by tp.id
  ) per_trip;

  if v_capacity < v_booked then
    raise exception 'The capacity cannot be less than % kg, which is already booked on an upcoming trip.', v_booked;
  end if;

  select coalesce(array_agg(distinct l.load_type_id), '{}')
  into v_locked_types
  from public.trips tp
  join public.matches m on m.trip_id = tp.id and m.status = 'accepted'
  join public.loads l on l.id = m.load_id
  where tp.truck_id = p_truck_id
    and tp.status in ('open', 'full')
    and tp.departs_at > now();

  select coalesce(array_agg(locked.id), '{}')
  into v_removed_types
  from unnest(v_locked_types) as locked(id)
  where locked.id <> all (v_new_types);

  if array_length(v_removed_types, 1) is not null then
    raise exception 'The load type % is already booked on an upcoming trip, so it cannot be removed.',
      v_removed_types[1];
  end if;

  v_capacity_diff := v_capacity - v_old_capacity;

  update public.trucks
  set plate_number = v_plate,
      capacity_kg = v_capacity,
      vehicle_type = v_vehicle_type,
      make_model = v_make_model,
      year = p_year
  where id = p_truck_id;

  if v_capacity_diff <> 0 then
    update public.trips
    set remaining_capacity_kg = remaining_capacity_kg + v_capacity_diff
    where truck_id = p_truck_id
      and status = 'open'
      and departs_at > now();
  end if;

  delete from public.truck_load_types where truck_id = p_truck_id;

  insert into public.truck_load_types (truck_id, load_type_id)
  select p_truck_id, wanted.id
  from unnest(v_new_types) as wanted(id);

  return jsonb_build_object(
    'truck_id', p_truck_id,
    'plate_number', v_plate,
    'capacity_kg', v_capacity,
    'vehicle_type', v_vehicle_type,
    'make_model', v_make_model,
    'year', p_year,
    'load_type_ids', v_new_types
  );
end;
$$;

revoke execute on function public.update_truck_details(uuid, text, numeric, text, text, integer, text[]) from public;
grant execute on function public.update_truck_details(uuid, text, numeric, text, text, integer, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- delete_truck()
--
-- A truck may be deleted only by its owner, and only when no trip is still
-- open and no shipment is in progress. The reason is raised so the modal can
-- show it next to the disabled Delete button.
-- ---------------------------------------------------------------------------

create or replace function public.delete_truck(p_truck_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_in_progress boolean;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to delete a truck.';
  end if;

  if p_truck_id is null then
    raise exception 'No truck was selected.';
  end if;

  select t.owner_id
  into v_owner
  from public.trucks t
  where t.id = p_truck_id
  for update;

  if not found then
    raise exception 'That truck was not found.';
  end if;

  if v_owner is distinct from auth.uid() then
    raise exception 'Only the owner of the truck can delete it.';
  end if;

  select exists (
    select 1
    from public.matches m
    join public.trips tp on tp.id = m.trip_id
    join public.payments p on p.match_id = m.id
    where tp.truck_id = p_truck_id
      and m.status = 'accepted'
      and p.status = 'paid'
      and coalesce(
        (
          select se.stage
          from public.shipment_events se
          where se.match_id = m.id
          order by se.created_at desc, se.id desc
          limit 1
        ),
        ''
      ) in ('picked_up', 'in_transit', 'arrived')
  )
  into v_in_progress;

  if v_in_progress then
    raise exception 'This truck cannot be deleted while it has a shipment in progress (picked up, in transit or arrived).';
  end if;

  if exists (
    select 1 from public.trips tp
    where tp.truck_id = p_truck_id and tp.status = 'open'
  ) then
    raise exception 'This truck cannot be deleted while it has open trips. Cancel them first.';
  end if;

  delete from public.trucks where id = p_truck_id;

  return jsonb_build_object('truck_id', p_truck_id, 'deleted', true);
end;
$$;

revoke execute on function public.delete_truck(uuid) from public;
grant execute on function public.delete_truck(uuid) to authenticated;
