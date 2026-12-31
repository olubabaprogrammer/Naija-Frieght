-- SMS notifications: a queue the database fills when something happens and the app empties by sending.
-- Run this file in the Supabase SQL editor after 015_protect_payments.sql.
-- It is safe to run again.
--
-- The queue is filled by triggers, so nothing is missed: not the payments the
-- webhook records and not the payouts the hourly job approves. No phone
-- number and no text is stored here; both are looked up when it is sent.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  match_id uuid references public.matches (id) on delete set null,
  kind text not null check (kind in (
    'new_request', 'new_offer', 'accepted', 'declined', 'payment_received',
    'arrived', 'deadline_reminder', 'payout_approved', 'refund_approved',
    'problem_reported'
  )),
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts integer not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  unique (match_id, kind, user_id)
);

create index if not exists notifications_pending_idx
  on public.notifications (created_at) where status = 'pending';
create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at);

-- Only the server reads or writes the queue.
alter table public.notifications enable row level security;
revoke all privileges on table public.notifications from anon, authenticated;
grant all privileges on table public.notifications to service_role;

-- ---------------------------------------------------------------------------
-- Filling the queue
-- ---------------------------------------------------------------------------

-- Queues one message for one side of a match. A problem here must never undo
-- the booking or the payment behind it, so it only leaves a warning.
create or replace function public.queue_notification(
  p_match_id uuid,
  p_side text,
  p_kind text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  select case when p_side = 'farmer' then l.farmer_id else tk.owner_id end
    into v_user_id
    from public.matches m
    join public.loads l on l.id = m.load_id
    join public.trips t on t.id = m.trip_id
    join public.trucks tk on tk.id = t.truck_id
    where m.id = p_match_id;

  if v_user_id is null then
    return;
  end if;

  -- Anybody can send requests, and every message costs money, so one person
  -- gets at most 5 messages a day about new requests and offers.
  if p_kind in ('new_request', 'new_offer') and (
    select count(*) from public.notifications n
    where n.user_id = v_user_id
      and n.kind in ('new_request', 'new_offer')
      and n.created_at > now() - interval '1 day'
  ) >= 5 then
    return;
  end if;

  insert into public.notifications (user_id, match_id, kind)
  values (v_user_id, p_match_id, p_kind)
  on conflict (match_id, kind, user_id) do nothing;
exception when others then
  raise warning 'Could not queue the % notification of match %: %', p_kind, p_match_id, sqlerrm;
end;
$$;

create or replace function public.notify_match_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      if new.initiated_by = 'truck_owner' then
        perform public.queue_notification(new.id, 'farmer', 'new_offer');
      else
        perform public.queue_notification(new.id, 'truck_owner', 'new_request');
      end if;
    end if;
  elsif new.status is distinct from old.status
    and new.status in ('accepted', 'declined')
  then
    -- The side that asked is the side that waits for the answer.
    perform public.queue_notification(new.id, new.initiated_by, new.status);
  end if;

  return new;
end;
$$;

drop trigger if exists matches_notify on public.matches;
create trigger matches_notify
after insert or update on public.matches
for each row execute function public.notify_match_change();

create or replace function public.notify_payment_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    perform public.queue_notification(new.match_id, 'truck_owner', 'payment_received');
  end if;

  if new.payout_status is distinct from old.payout_status then
    if new.payout_status = 'released' then
      perform public.queue_notification(new.match_id, 'truck_owner', 'payout_approved');
    elsif new.payout_status = 'refunded' then
      perform public.queue_notification(new.match_id, 'farmer', 'refund_approved');
    elsif new.payout_status = 'disputed' then
      perform public.queue_notification(new.match_id, 'truck_owner', 'problem_reported');
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists payments_notify on public.payments;
create trigger payments_notify
after update on public.payments
for each row execute function public.notify_payment_change();

create or replace function public.notify_arrival()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.queue_notification(new.match_id, 'farmer', 'arrived');
  return new;
end;
$$;

drop trigger if exists shipment_events_notify_arrival on public.shipment_events;
create trigger shipment_events_notify_arrival
after insert on public.shipment_events
for each row when (new.stage = 'arrived')
execute function public.notify_arrival();

-- One reminder in the last day before a payout is approved automatically.
create or replace function public.queue_deadline_reminders()
returns void
language sql
security definer
set search_path = public
as $$
  select public.queue_notification(p.match_id, 'farmer', 'deadline_reminder')
  from public.payments p
  where p.status = 'paid'
    and p.payout_status = 'held'
    and p.auto_approve_at > now()
    and p.auto_approve_at <= now() + interval '1 day';
$$;

-- ---------------------------------------------------------------------------
-- Emptying the queue
-- ---------------------------------------------------------------------------

-- Hands the server the next messages to send. A message is tried 3 times, at
-- least 10 minutes apart, and two servers never get the same one.
create or replace function public.claim_notifications(p_limit integer)
returns table (
  id uuid,
  kind text,
  attempts integer,
  phone text,
  origin text,
  destination text,
  auto_approve_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  -- Old news and news that is no longer true is not worth a message.
  update public.notifications n
    set status = 'skipped'
    where n.status = 'pending'
      and (
        n.created_at < now() - interval '1 day'
        or n.match_id is null
        or (n.kind in ('new_request', 'new_offer') and not exists (
          select 1 from public.matches m
          where m.id = n.match_id and m.status = 'pending'
        ))
        or (n.kind in ('arrived', 'deadline_reminder') and not exists (
          select 1 from public.payments p
          where p.match_id = n.match_id and p.payout_status = 'held'
        ))
      );

  return query
  with claimed as (
    update public.notifications n
      set attempts = n.attempts + 1, claimed_at = now()
      where n.id in (
        select c.id from public.notifications c
        where c.status = 'pending'
          and c.attempts < 3
          and (c.claimed_at is null or c.claimed_at < now() - interval '10 minutes')
        order by c.created_at
        limit p_limit
        for update skip locked
      )
      returning n.id, n.kind, n.attempts, n.user_id, n.match_id
  )
  select c.id, c.kind, c.attempts, pr.phone, l.origin, l.destination, p.auto_approve_at
  from claimed c
  join public.profiles pr on pr.id = c.user_id
  join public.matches m on m.id = c.match_id
  join public.loads l on l.id = m.load_id
  left join public.payments p on p.match_id = m.id;
end;
$$;

-- None of these may be called by a user of the app.
revoke execute on function public.queue_notification(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.notify_match_change() from public, anon, authenticated;
revoke execute on function public.notify_payment_change() from public, anon, authenticated;
revoke execute on function public.notify_arrival() from public, anon, authenticated;
revoke execute on function public.queue_deadline_reminders() from public, anon, authenticated;
revoke execute on function public.claim_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_notifications(integer) to service_role;

select cron.schedule(
  'queue-deadline-reminders',
  '15 * * * *',
  'select public.queue_deadline_reminders()'
);
