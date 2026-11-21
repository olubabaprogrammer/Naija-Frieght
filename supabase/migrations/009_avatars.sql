-- Avatars and driver profiles: the saved photo path, the public avatar
-- bucket and its policies, the short description, and the driver functions
-- the farmers read.
--
-- Run this file in the Supabase SQL editor after 008_cost_sharing.sql.
-- It is safe to run again: every statement either checks whether it has
-- already been done or replaces what it replaces.

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists avatar_path text;

alter table public.profiles
  add column if not exists bio text;

-- A previous partial session stored a full public URL in avatar_url. If that
-- column is there, keep what it held by copying it into avatar_path. The app
-- treats an absolute URL in avatar_path as an already-public URL, so no photo
-- is lost when the old column is no longer used.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'avatar_url'
  ) then
    execute $copy$
      update public.profiles
      set avatar_path = avatar_url
      where avatar_url is not null
        and avatar_path is null
    $copy$;
  end if;
end $$;

-- The users keep the right to change their own name, phone, description and
-- photo path (the update policy still limits them to their own row). The
-- role is deliberately left out, so it remains non-updatable.
revoke update on table public.profiles from anon;
revoke update on table public.profiles from authenticated;
grant update (full_name, phone, bio, avatar_path)
  on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- The avatar bucket
--
-- Public read, so a photo can be loaded with a plain URL. 2 MB at most and
-- JPEG, PNG or WebP only. Each user may write only inside the folder named
-- after their own user id. The name must match AVATAR_BUCKET in
-- lib/avatar/constants.ts.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars public read" on storage.objects;
drop policy if exists "avatars read" on storage.objects;
create policy "avatars read"
on storage.objects for select
using (bucket_id = 'avatars');

drop policy if exists "avatars owner insert" on storage.objects;
drop policy if exists "avatars insert own" on storage.objects;
create policy "avatars insert own"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'avatars'
  and name like auth.uid()::text || '/%'
);

drop policy if exists "avatars owner update" on storage.objects;
drop policy if exists "avatars update own" on storage.objects;
create policy "avatars update own"
on storage.objects for update to authenticated
using (
  bucket_id = 'avatars'
  and name like auth.uid()::text || '/%'
)
with check (
  bucket_id = 'avatars'
  and name like auth.uid()::text || '/%'
);

drop policy if exists "avatars owner delete" on storage.objects;
drop policy if exists "avatars delete own" on storage.objects;
create policy "avatars delete own"
on storage.objects for delete to authenticated
using (
  bucket_id = 'avatars'
  and name like auth.uid()::text || '/%'
);

-- ---------------------------------------------------------------------------
-- The candidate trips of the farmers
--
-- get_open_trips() also returns the driver of the truck: the name, the phone,
-- the photo path and the short description the farmer sees before booking.
-- The return type of the function changed, so the old one is dropped and made
-- again.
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
    p.phone,
    p.avatar_path,
    p.bio,
    t.plate_number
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
-- The driver of one trip
--
-- The shipment page uses this to show the farmer who is driving. It only
-- answers for a trip that is still open, or for a trip the caller is part of
-- through one of its matches.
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
  select
    p.id,
    p.full_name,
    p.phone,
    p.avatar_path,
    p.bio,
    t.plate_number
  from public.trips tp
  join public.trucks t on t.id = tp.truck_id
  join public.profiles p on p.id = t.owner_id
  where tp.id = p_trip_id
    and (
      tp.status = 'open'
      or exists (
        select 1
        from public.matches m
        join public.loads l on l.id = m.load_id
        where m.trip_id = tp.id
          and (l.farmer_id = auth.uid() or t.owner_id = auth.uid())
      )
    );
$$;

revoke execute on function public.get_trip_driver(uuid) from public;
grant execute on function public.get_trip_driver(uuid) to authenticated;
