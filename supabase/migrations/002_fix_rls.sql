create or replace function public.is_trip_owner(p_trip_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trips tp join public.trucks t on t.id = tp.truck_id
                 where t.owner_id = p_user_id and tp.id = p_trip_id);
$$;

create or replace function public.is_load_owner(p_load_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.loads l
                 where l.farmer_id = p_user_id and l.id = p_load_id);
$$;

drop policy if exists "truck_load_types read own" on public.truck_load_types;
create policy "truck_load_types read own" on public.truck_load_types for select to authenticated
  using (exists (select 1 from public.trucks t where t.id = truck_load_types.truck_id and t.owner_id = auth.uid()));

drop policy if exists "truck_load_types insert own" on public.truck_load_types;
create policy "truck_load_types insert own" on public.truck_load_types for insert to authenticated
  with check (exists (select 1 from public.trucks t where t.id = truck_load_types.truck_id and t.owner_id = auth.uid()));

drop policy if exists "truck_load_types update own" on public.truck_load_types;
create policy "truck_load_types update own" on public.truck_load_types for update to authenticated
  using (exists (select 1 from public.trucks t where t.id = truck_load_types.truck_id and t.owner_id = auth.uid()))
  with check (exists (select 1 from public.trucks t where t.id = truck_load_types.truck_id and t.owner_id = auth.uid()));

drop policy if exists "trucks delete own" on public.trucks;
create policy "trucks delete own" on public.trucks for delete to authenticated
  using (owner_id = auth.uid());
