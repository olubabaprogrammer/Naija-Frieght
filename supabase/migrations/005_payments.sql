-- Payments: the money a farmer pays for a booked load, and the log of everything Paystack tells us.
-- Run this file in the Supabase SQL editor (Dashboard -> SQL Editor -> New query)
-- after 001_init.sql, 002_fix_rls.sql, 003_fix_rls_2.sql and 004_matching.sql.
--
-- WARNING: never run ALTER TABLE ... FORCE ROW LEVEL SECURITY on matches, trips,
-- loads or trucks. The RLS helpers in 001_init.sql and 004_matching.sql rely
-- on the table owner bypassing RLS to break the cycle between the policies of
-- those tables. Forcing RLS makes those policies recurse infinitely.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One payment per accepted match. The money is held (payout_status 'held')
-- until the delivery is confirmed, then released to the truck owner.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches (id) on delete cascade,
  payer_id uuid not null references public.profiles (id) on delete cascade,
  amount_kobo bigint not null check (amount_kobo > 0),
  currency text not null default 'NGN',
  reference text not null unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  payout_status text not null default 'held' check (payout_status in ('held', 'released', 'refunded')),
  paystack_transaction_id text,
  paid_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now()
);

-- Everything Paystack sends us, kept as an audit log. The unique event_id is
-- what makes the webhook idempotent: the same event is never stored twice.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  reference text,
  event_type text not null,
  event_id text not null unique,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists payments_payer_id_idx on public.payments (payer_id);
create index if not exists payment_events_reference_idx on public.payment_events (reference);

-- ---------------------------------------------------------------------------
-- RLS helper functions
-- ---------------------------------------------------------------------------

-- True when the given user owns the truck behind the trip of the given match.
-- This is a security definer function so it can look at matches, trips and
-- trucks without the RLS of those tables hiding the rows. The user is taken
-- from the request, so a caller cannot ask about another user.
create or replace function public.is_match_trip_owner(p_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.matches m
    join public.trips tp on tp.id = m.trip_id
    join public.trucks t on t.id = tp.truck_id
    where m.id = p_match_id and t.owner_id = auth.uid()
  );
$$;

-- An earlier draft of this migration took the user id as an argument, which
-- let any caller ask about another user. The old signature is dropped so it
-- cannot be called any more.
drop function if exists public.is_match_trip_owner(uuid, uuid);

revoke execute on function public.is_match_trip_owner(uuid) from public;
grant execute on function public.is_match_trip_owner(uuid) to authenticated;

-- The truck owner agrees the price of a request before accepting it. A farmer
-- may send a request without naming a price, and without this there would be
-- no amount to pay.
create or replace function public.set_agreed_price(
  p_match_id uuid,
  p_agreed_price numeric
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

  update public.matches
    set agreed_price = p_agreed_price
    where id = p_match_id;

  return jsonb_build_object('match_id', p_match_id, 'agreed_price', p_agreed_price);
end;
$$;

revoke execute on function public.set_agreed_price(uuid, numeric) from public;
grant execute on function public.set_agreed_price(uuid, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- Payments are written only by the server, with the service-role client, so
-- normal users get no insert, update or delete privilege at all. They may
-- read their own payments: the farmer who paid, and the truck owner who is
-- going to receive the money.
-- ---------------------------------------------------------------------------

alter table public.payments enable row level security;
alter table public.payment_events enable row level security;

create policy "payments read own or trip owner" on public.payments for select to authenticated
  using (
    payer_id = auth.uid()
    or public.is_match_trip_owner(match_id)
  );

-- The event log is for the server and the auditors only.
revoke all privileges on table public.payment_events from anon, authenticated;

-- The payment rows are read-only for the signed-in users. Every privilege is
-- taken away first, so nothing (not even truncate or trigger) is left behind.
revoke all privileges on table public.payments from anon, authenticated;
grant select on table public.payments to authenticated;
grant all privileges on table public.payments to service_role;
grant all privileges on table public.payment_events to service_role;
