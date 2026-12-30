-- Automatic payout approval: a load that arrived is confirmed after 3 days when the farmer says nothing.
-- Run this file in the Supabase SQL editor after 013_marketplace_duplicates.sql.
-- It is safe to run again.
--
-- Like every payout in this app, this only records the decision. Nobody is
-- paid by it: an admin still has to send the money.

-- ---------------------------------------------------------------------------
-- The deadline
-- ---------------------------------------------------------------------------

-- When the payout is approved unless the farmer confirms or reports a problem
-- first. It is stored, so the pages show exactly the time the job works with.
alter table public.payments
  add column if not exists auto_approve_at timestamptz;

create index if not exists payments_auto_approve_at_idx
  on public.payments (auto_approve_at)
  where status = 'paid' and payout_status = 'held';

-- The 3 days start when the load is marked as arrived, but never before the
-- planned departure: a truck owner who marks a load as arrived before the
-- truck has left does not get the money any sooner.
create or replace function public.set_auto_approve_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.payments p
    set auto_approve_at = greatest(now(), t.departs_at) + interval '3 days'
    from public.matches m
    join public.trips t on t.id = m.trip_id
    where m.id = new.match_id and p.match_id = m.id;

  return new;
end;
$$;

revoke execute on function public.set_auto_approve_at() from public, anon, authenticated;

drop trigger if exists shipment_events_set_auto_approve_at on public.shipment_events;
create trigger shipment_events_set_auto_approve_at
after insert on public.shipment_events
for each row when (new.stage = 'arrived')
execute function public.set_auto_approve_at();

-- The loads that arrived before this migration get the full 3 days from now,
-- because their farmers were never told about a deadline.
update public.payments p
  set auto_approve_at = greatest(now(), t.departs_at) + interval '3 days'
  from public.matches m
  join public.trips t on t.id = m.trip_id
  where p.match_id = m.id
    and p.auto_approve_at is null
    and p.status = 'paid'
    and p.payout_status = 'held'
    and exists (
      select 1 from public.shipment_events e
      where e.match_id = m.id and e.stage = 'arrived'
    );

-- ---------------------------------------------------------------------------
-- The job
--
-- It takes the same lock on the match as confirm_delivery() and
-- report_problem(), so a farmer who reports a problem at the last moment
-- either comes first and stops the approval, or is told it was delivered.
-- ---------------------------------------------------------------------------

create or replace function public.approve_overdue_payouts()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match_id uuid;
  v_count integer := 0;
begin
  for v_match_id in
    select match_id from public.payments
    where status = 'paid'
      and payout_status = 'held'
      and auto_approve_at <= now()
    order by auto_approve_at
  loop
    -- A match somebody is working on right now is left for the next run.
    perform 1 from public.matches
      where id = v_match_id and status = 'accepted'
      for update skip locked;
    if not found then
      continue;
    end if;

    -- The state is read again now that the match is locked.
    if exists (
      select 1 from public.shipment_events
      where match_id = v_match_id and stage in ('delivered', 'disputed')
    ) then
      continue;
    end if;

    update public.payments
      set payout_status = 'released', released_at = now()
      where match_id = v_match_id
        and status = 'paid'
        and payout_status = 'held'
        and auto_approve_at <= now();
    if not found then
      continue;
    end if;

    -- No actor: nobody pressed the button.
    insert into public.shipment_events (match_id, stage, note, actor_id)
    values (
      v_match_id,
      'delivered',
      'Confirmed automatically: the farmer did not confirm the delivery or report a problem within 3 days.',
      null
    );

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- Only the scheduled job may call it, never a user of the app.
revoke execute on function public.approve_overdue_payouts() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The schedule: every hour, at 5 past. Scheduling the same name again
-- replaces the job.
-- ---------------------------------------------------------------------------

create extension if not exists pg_cron;

select cron.schedule(
  'approve-overdue-payouts',
  '5 * * * *',
  'select public.approve_overdue_payouts()'
);
