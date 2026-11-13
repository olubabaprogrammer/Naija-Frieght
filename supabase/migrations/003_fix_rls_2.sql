-- RLS corrections for the freight app.
--
-- The policies below are replaced with equivalent checks that do not depend on
-- the row being written already existing, and the missing DELETE policies are
-- added. No tables or columns are changed.

-- Trips: the old insert policy checked is_trip_owner(trip_id, ...), which looks
-- the row up in the trips table. PostgreSQL validates a row-level security
-- WITH CHECK before the row is written, so that lookup could never find the new
-- trip and every trip insert was rejected. The ownership of the truck is now
-- checked directly instead.
drop policy if exists "trips insert own" on public.trips;
create policy "trips insert own" on public.trips for insert to authenticated
  with check (exists (select 1 from public.trucks t where t.id = trips.truck_id and t.owner_id = auth.uid()));

-- Trips: the read and update policies used the same helper function; the check
-- is written out directly so the policies no longer depend on the helper.
drop policy if exists "trips read own or open" on public.trips;
create policy "trips read own or open" on public.trips for select to authenticated
  using (status = 'open' or exists (select 1 from public.trucks t where t.id = trips.truck_id and t.owner_id = auth.uid()));

drop policy if exists "trips update own" on public.trips;
create policy "trips update own" on public.trips for update to authenticated
  using (exists (select 1 from public.trucks t where t.id = trips.truck_id and t.owner_id = auth.uid()))
  with check (exists (select 1 from public.trucks t where t.id = trips.truck_id and t.owner_id = auth.uid()));

-- Trips: there was no DELETE policy, so removing a truck (which cascades to
-- its trips) could be refused by row-level security.
drop policy if exists "trips delete own" on public.trips;
create policy "trips delete own" on public.trips for delete to authenticated
  using (exists (select 1 from public.trucks t where t.id = trips.truck_id and t.owner_id = auth.uid()));

-- truck_load_types: there was no DELETE policy, so removing a truck (which
-- cascades to its load types) could be refused by row-level security.
drop policy if exists "truck_load_types delete own" on public.truck_load_types;
create policy "truck_load_types delete own" on public.truck_load_types for delete to authenticated
  using (exists (select 1 from public.trucks t where t.id = truck_load_types.truck_id and t.owner_id = auth.uid()));

-- Loads: the read policy went through is_load_owner; the farmer's own row is
-- checked directly now, and the missing DELETE policy is added.
drop policy if exists "loads read own" on public.loads;
create policy "loads read own" on public.loads for select to authenticated
  using (farmer_id = auth.uid());

drop policy if exists "loads delete own" on public.loads;
create policy "loads delete own" on public.loads for delete to authenticated
  using (farmer_id = auth.uid());

-- Matches: the same problem as trips -- is_match_participant(id, ...) looked
-- for the match that was being inserted, so it could never succeed. The
-- farmer's load and the owner's trip are checked directly instead.
drop policy if exists "matches insert participants" on public.matches;
create policy "matches insert participants" on public.matches for insert to authenticated
  with check (
    exists (select 1 from public.loads l where l.id = matches.load_id and l.farmer_id = auth.uid())
    or exists (select 1 from public.trips tp join public.trucks t on t.id = tp.truck_id
               where tp.id = matches.trip_id and t.owner_id = auth.uid())
  );
