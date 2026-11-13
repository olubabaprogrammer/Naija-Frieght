-- Initial schema for the Nigerian freight-matching app.
-- Run this file in the Supabase SQL editor (Dashboard -> SQL Editor -> New query).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.load_types (
  id text primary key,
  name text not null
);

-- Pairs of load types that may share the same truck.
create table public.load_compatibility (
  type_a text not null references public.load_types (id) on delete cascade,
  type_b text not null references public.load_types (id) on delete cascade,
  primary key (type_a, type_b)
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  role text not null check (role in ('farmer', 'truck_owner')) default 'farmer',
  created_at timestamptz not null default now()
);

create table public.trucks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  plate_number text not null unique,
  capacity_kg integer not null check (capacity_kg > 0),
  created_at timestamptz not null default now()
);

create table public.truck_load_types (
  truck_id uuid not null references public.trucks (id) on delete cascade,
  load_type_id text not null references public.load_types (id) on delete cascade,
  primary key (truck_id, load_type_id)
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  truck_id uuid not null references public.trucks (id) on delete cascade,
  origin text not null,
  destination text not null,
  departs_at timestamptz not null,
  remaining_capacity_kg integer not null check (remaining_capacity_kg >= 0),
  status text not null default 'open' check (status in ('open', 'in_progress', 'completed', 'cancelled'))
);

create table public.loads (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles (id) on delete cascade,
  load_type_id text not null references public.load_types (id),
  description text,
  weight_kg integer not null check (weight_kg > 0),
  origin text not null,
  destination text not null,
  deadline timestamptz,
  status text not null default 'open' check (status in ('open', 'matched', 'in_transit', 'delivered', 'cancelled'))
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  load_id uuid not null references public.loads (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  agreed_price numeric(12, 2),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (load_id, trip_id)
);

create table public.shipment_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  stage text not null,
  note text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Seed data
-- ---------------------------------------------------------------------------

insert into public.load_types (id, name) values
  ('fresh_produce', 'Fresh Produce'),
  ('livestock', 'Livestock'),
  ('dry_grains', 'Dry Grains'),
  ('chemicals', 'Chemicals');

-- Only fresh_produce and dry_grains may be mixed on the same truck.
insert into public.load_compatibility (type_a, type_b) values
  ('fresh_produce', 'dry_grains');

-- A load may always share a truck with a load of the same type.
-- Parameter names are prefixed because unqualified names would be shadowed
-- by the type_a / type_b columns of load_compatibility.
create or replace function public.can_share_truck(p_type_a text, p_type_b text)
returns boolean
language sql
stable
as $$
  select p_type_a = p_type_b
    or exists (
      select 1 from public.load_compatibility lc
      where (lc.type_a = p_type_a and lc.type_b = p_type_b)
         or (lc.type_a = p_type_b and lc.type_b = p_type_a)
    );
$$;

-- ---------------------------------------------------------------------------
-- Auto-create a profile on signup
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone',
    case
      when new.raw_user_meta_data ->> 'role' = 'truck_owner' then 'truck_owner'
      else 'farmer'
    end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS helper functions
--
-- These run as the function owner (which bypasses RLS) so that policy
-- sub-queries can look across several tables without the policies of those
-- tables hiding the rows we need to check.
-- ---------------------------------------------------------------------------

-- True when the given user owns the truck behind the trip.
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

-- True when the given user owns the truck behind a truck_load_types row.
create or replace function public.is_truck_owner(p_truck_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.trucks t where t.id = p_truck_id and t.owner_id = p_user_id
  );
$$;

-- True when the given user is the farmer behind the load.
create or replace function public.is_load_owner(p_load_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.loads l where l.id = p_load_id and l.farmer_id = p_user_id
  );
$$;

-- True when the given user is either the farmer or the truck owner on a match.
create or replace function public.is_match_participant(p_match_id uuid, p_user_id uuid)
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
      and (l.farmer_id = p_user_id or t.owner_id = p_user_id)
  );
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.load_types enable row level security;
alter table public.load_compatibility enable row level security;
alter table public.profiles enable row level security;
alter table public.trucks enable row level security;
alter table public.truck_load_types enable row level security;
alter table public.trips enable row level security;
alter table public.loads enable row level security;
alter table public.matches enable row level security;
alter table public.shipment_events enable row level security;

-- load_types: any logged-in user may read.
create policy "load_types read for authenticated"
on public.load_types for select to authenticated using (true);

-- load_compatibility: any logged-in user may read.
create policy "load_compatibility read for authenticated"
on public.load_compatibility for select to authenticated using (true);

-- profiles: users read and update only their own row.
create policy "profiles read own"
on public.profiles for select to authenticated using (auth.uid() = id);

create policy "profiles update own"
on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- trucks: owners manage their own trucks.
create policy "trucks read own"
on public.trucks for select to authenticated using (owner_id = auth.uid());

create policy "trucks insert own"
on public.trucks for insert to authenticated with check (owner_id = auth.uid());

create policy "trucks update own"
on public.trucks for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "trucks delete own"
on public.trucks for delete to authenticated using (owner_id = auth.uid());

-- truck_load_types: managed through the owning truck.
create policy "truck_load_types read own"
on public.truck_load_types for select to authenticated
using (public.is_truck_owner(truck_id, auth.uid()));

create policy "truck_load_types insert own"
on public.truck_load_types for insert to authenticated
with check (public.is_truck_owner(truck_id, auth.uid()));

create policy "truck_load_types delete own"
on public.truck_load_types for delete to authenticated
using (public.is_truck_owner(truck_id, auth.uid()));

-- trips: owners manage their own trips; any logged-in user may read open trips.
create policy "trips read own or open"
on public.trips for select to authenticated
using (
  status = 'open'
  or public.is_trip_owner(id, auth.uid())
);

create policy "trips insert own"
on public.trips for insert to authenticated
with check (public.is_trip_owner(truck_id, auth.uid()));

create policy "trips update own"
on public.trips for update to authenticated
using (public.is_trip_owner(id, auth.uid()))
with check (public.is_trip_owner(truck_id, auth.uid()));

create policy "trips delete own"
on public.trips for delete to authenticated
using (public.is_trip_owner(id, auth.uid()));

-- loads: farmers manage only their own loads.
create policy "loads read own"
on public.loads for select to authenticated using (farmer_id = auth.uid());

create policy "loads insert own"
on public.loads for insert to authenticated with check (farmer_id = auth.uid());

create policy "loads update own"
on public.loads for update to authenticated using (farmer_id = auth.uid()) with check (farmer_id = auth.uid());

create policy "loads delete own"
on public.loads for delete to authenticated using (farmer_id = auth.uid());

-- matches: visible to the farmer and the truck owner involved.
create policy "matches read participants"
on public.matches for select to authenticated
using (
  public.is_load_owner(load_id, auth.uid())
  or public.is_trip_owner(trip_id, auth.uid())
);

create policy "matches insert participants"
on public.matches for insert to authenticated
with check (
  public.is_load_owner(load_id, auth.uid())
  or public.is_trip_owner(trip_id, auth.uid())
);

create policy "matches update participants"
on public.matches for update to authenticated
using (
  public.is_load_owner(load_id, auth.uid())
  or public.is_trip_owner(trip_id, auth.uid())
);

create policy "matches delete participants"
on public.matches for delete to authenticated
using (
  public.is_load_owner(load_id, auth.uid())
  or public.is_trip_owner(trip_id, auth.uid())
);

-- shipment_events: visible to the participants of the parent match.
create policy "shipment_events read participants"
on public.shipment_events for select to authenticated
using (public.is_match_participant(match_id, auth.uid()));

create policy "shipment_events insert participants"
on public.shipment_events for insert to authenticated
with check (public.is_match_participant(match_id, auth.uid()));

create policy "shipment_events update participants"
on public.shipment_events for update to authenticated
using (public.is_match_participant(match_id, auth.uid()));

create policy "shipment_events delete participants"
on public.shipment_events for delete to authenticated
using (public.is_match_participant(match_id, auth.uid()));
