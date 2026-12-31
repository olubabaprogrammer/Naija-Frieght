# Project State

## Tech stack

Next.js 16 (App Router, Turbopack, React 19, TypeScript strict), Supabase
(Postgres + Auth via `@supabase/ssr`), plain CSS in one file
(`app/globals.css`). No UI library, no ORM. The map of a route is Leaflet
with React Leaflet and the free OpenStreetMap tiles (no key, no account, no
paid service). The price of a load is worked out by a pure module
(`lib/pricing/`). Tests run with Vitest. Commands:
`npm run dev`, `npm run build`, `npx tsc --noEmit`, `npm test`,
`npm run test:webhook`, `npm run seed:demo`, `npm run setup:avatars`,
`npm run check:overflow`.

## Database (Supabase Postgres)

| Table | Purpose |
| --- | --- |
| `load_types` | Seeded list of cargo types (fresh produce, livestock, dry grains, chemicals). |
| `load_compatibility` | Which load types may share one truck. |
| `profiles` | One row per user: name, phone, role (`farmer` / `truck_owner`), the optional short description (`bio`), the saved avatar path (`avatar_path`), the optional `business_name` (farm or company) and the optional `home_state` (one of the Nigerian states). Created by a signup trigger. |
| `trucks` | A truck: owner, plate number, capacity in kg and the optional `vehicle_type`, `make_model` and `year`. |
| `truck_load_types` | Which load types a truck may carry (many-to-many). |
| `trips` | A truck journey: route (origin, via states, destination), departure, remaining capacity, the optional `full_truck_price` (the price of the whole route with a full truck), status (`open`, `full`, `in_progress`, `completed`, `cancelled`). |
| `loads` | A farmer's cargo: type, weight, route, deadline, status. |
| `matches` | A load paired with a trip: status (`pending`, `accepted`, `declined`, ...), the price the farmer offers, the price agreed, the `price_breakdown` (a snapshot of how the price was worked out). |
| `payments` | The money for one accepted match: amount in kobo, the Paystack reference, status (`pending`, `paid`, `failed`) and payout status (`held`, `released`, `refunded`). One payment per match. |
| `payment_events` | Everything Paystack sends, kept as an audit log. The unique `event_id` makes the webhook idempotent. |
| `shipment_events` | Timeline entries on a match: the stage, who did it and when. One row per stage. |
| `admins` | The users who may use the admin area. Only the SQL editor can write here; the signed-in users have no privilege on the table at all. |
| `admin_actions` | The audit log of the admin area: who did what, to which shipment or payment, with a note. Append only. |

## Routes

| Route | What it does |
| --- | --- |
| `/` | The public landing page for everyone, signed in or not. Its buttons follow the session: Try the demo / Sign up / Log in when logged out, and Go to my dashboard (role-aware) / Try the demo when logged in. |
| `/demo` | The public demo: the real matching engine on sample data, in the browser. Nothing is saved. |
| `/login` | Public sign-in form (server action). |
| `/signup` | Public sign-up form: email, password, name, phone, role. |
| `/dashboard` | Signed-in only; sends farmers to `/farmer`, truck owners to `/truck-owner`. |
| `/farmer` | Farmers only: the dashboard overview with the welcome, the stat cards, the action-needed items and the recent activity. |
| `/farmer/loads` | Farmers only: every load with a status filter (all, open, matched, cancelled), Find trucks, Cancel and Post a load. |
| `/farmer/loads/new` | Farmers only: the existing load form, opened from the overview and the load list. |
| `/farmer/loads/[id]` | Farmers only: the ranked trucks that can carry one load, with the ones that cannot and why. |
| `/farmer/requests` | Farmers only: every match request with its status badge, its quote and Pay now where relevant. |
| `/farmer/shipments` | Farmers only: the paid shipments with the stage badge, the payout state and the Track shipment link. |
| `/truck-owner` | Truck owners only: the dashboard overview with the welcome, the stat cards, the action-needed items and the recent activity. |
| `/truck-owner/trucks` | Truck owners only: the fleet with capacity and load types, delete buttons and Add a truck. |
| `/truck-owner/trucks/new` | Truck owners only: the existing truck form, opened from the overview and the fleet list. |
| `/truck-owner/trips` | Truck owners only: every trip with a status filter (all, open, full, cancelled), the route, the departure, the fill meter, the sharing loads, the earnings so far and the potential earnings, Cancel and Post a trip. |
| `/truck-owner/trips/new` | Truck owners only: the existing trip form with the via states and the full-truck price. |
| `/truck-owner/requests` | Truck owners only: every request on their trips with its status badge, its system quote and breakdown, and Accept and Decline where it is pending. |
| `/truck-owner/shipments` | Truck owners only: the paid shipments with the stage badge, the payout state and the Update stage link. |
| `/marketplace` | Signed-in farmers and truck owners only: sends a farmer to the trucks board and a truck owner to the loads board. |
| `/marketplace/trucks` | Both roles: the board of open future trucks with the from/to state, load type, date, sort and "only mine" filters, 12 a page, the "for which of my loads" fit selector and the truck cards. |
| `/marketplace/trucks/[tripId]` | Both roles: one truck with its route map and the full fit check; a farmer sees the system quote or types a price and requests the truck. |
| `/marketplace/loads` | Both roles: the board of open loads with a future deadline, the same filters, 12 a page and the "for which of my trips" fit selector. |
| `/marketplace/loads/[loadId]` | Both roles: one load with its route map and the full fit check; a truck owner picks one of their trips and offers it. |
| `/shipments/[matchId]` | The farmer and the truck owner of one booked match: the route, the load, the price, the payment state, the map of the route with the truck at the stage of the shipment, the timeline of the shipment and the other party's name and phone. The truck owner marks the stages, the farmer confirms the delivery or reports a problem. |
| `/payments/callback` | Where Paystack sends the farmer back after paying. Confirms the payment with Paystack and shows what happened. |
| `/api/paystack/webhook` | Where Paystack posts its events. Checks the signature, stores the event and marks the payment as paid. |
| `/admin` | Admins only: the overview cards (users, active shipments, the money held, released, refunded and disputed) and the open disputes. |
| `/admin/shipments` | Admins only: every shipment with the load, the route, both parties, the price, the payment, the payout status and the stage. Filter by payout status and stage, search by payment reference, 20 rows a page. |
| `/admin/shipments/[matchId]` | Admins only: one shipment with both parties and their phone numbers, the payment, the map of the route, the timeline and the resolution of a dispute. |
| `/admin/disputes` | Admins only: the disputed payments, the oldest one first, each one linking to its detail page. |
| `/admin/log` | Admins only: the audit log of the admin actions, the newest one first. |

`proxy.ts` (Next 16's middleware) keeps signed-out visitors on `/login`,
sends signed-in users off the auth pages and keeps `/admin` for the admins
only: it asks the database (`is_admin()`) on every request below `/admin` and
sends everybody else back to `/dashboard`. The admin pages ask again on the
server (`requireAdmin()` in `lib/admin/access.ts`), so the check does not
depend on the browser. All the dashboard pages are `force-dynamic`;
`cacheComponents` is off so nothing is prerendered with a stale session.

The landing page `/` and the demo `/demo` are public to everybody: a visitor
without a session may open them, and a signed-in visitor who opens `/` sees
the landing page with the buttons of their session instead of being redirected
to their dashboard. `/login` and `/signup` still send a signed-in user to
`/dashboard`, and `/dashboard` still sends each user to the dashboard of their
role. Every other route keeps its protection.

The landing page itself is a static page under `public/landing/` (`index.html`,
`css/style.css`, `js/script.js`, and `hero.svg` / `hero.jpg`), served at `/` by
a `beforeFiles` rewrite in `next.config.ts`, with its own masthead and a public
session API route at `app/api/landing-session/route.ts` (`/landing/*` and
`/api/landing-session` are public in `proxy.ts`). The Match Room is a looping
demo of the real posting-to-booking flow, replacing the old radar sweep. Three
sample load tabs (Tomatoes, Cattle, Maize) each play a 14.6s story one plain
step at a time: "Post your load", "Drivers send offers" (three offers arrive
one at a time as driver, route, price and one short fit line), "Accept one"
(the farmer selects one offer and taps "Accept offer") and "Booked" (the real
app outcome: an `accepted` match badge, a `Matched` load status and "Offer
accepted. The load is now booked and ready to pay."). The Tomato sample is
Kano → Lagos; all routes, weights, prices and drivers are sample data labelled
as a demo, with prices derived from the app's fair-share rule. A Pause/Resume
button stops and resumes the loop; the timeline also pauses while the Match
Room is off-screen, the page is hidden or a dialog is open. With
`prefers-reduced-motion: reduce` the pause button is hidden and the static
Booked frame is shown immediately. The Match Room scopes the app's petrol,
coral and status palette plus Plus Jakarta Sans to the console so visitors
recognise the logged-in screens; the rest of `public/landing/` keeps its own
styling.

## Migrations (run in order in the Supabase SQL editor)

1. `001_init.sql` — tables, seed data, signup trigger, RLS policies.
2. `002_fix_rls.sql` — repairs `is_trip_owner` / `is_load_owner` (they
   referenced columns that do not exist), rewrites the `truck_load_types`
   policies to check truck ownership, adds the `trucks` delete policy.
3. `003_fix_rls_2.sql` — replaces the `trips` and `matches` insert policies
   (they checked a row that does not exist yet during an insert) and adds the
   missing `trips`, `truck_load_types` and `loads` delete policies.
4. `004_matching.sql` — adds `trips.via_states`, the `full` trip status and
   the `declined` match status; adds the security definer functions
   `get_open_trips()`, `accept_match(uuid)` and `decline_match(uuid)`; audits
   the RLS of `matches`, `trips` and `loads`.
5. `005_payments.sql` — adds the `payments` and `payment_events` tables, the
   security definer functions `is_match_trip_owner(uuid)` and
   `set_agreed_price(uuid, numeric)`, and the RLS of the payment tables.

   The payment rules after 005:

   | Table | Who may read | Who may write |
   | --- | --- | --- |
   | `payments` | the farmer who paid, the owner of the truck the load was requested on | service role only. The signed-in users keep the `select` privilege and nothing else. |
   | `payment_events` | nobody but the service role | service role only |

6. `006_shipments.sql` — shipment tracking. It adds `shipment_events.actor_id`,
   the stage check, the unique `(match_id, stage)` constraint, the
   `matches.accepted_at` column (stamped by a trigger, so `accept_match()`
   does not change) and the `disputed` state on `payments.payout_status`. It
   replaces the two-argument `is_match_participant` with a one-argument
   version that takes the user from the request, and adds
   `shipment_viewer_role(uuid)`. It writes the shipment events through three
   security definer functions only:

   | Function | Who may call it | What it does |
   | --- | --- | --- |
   | `advance_shipment(uuid, text, text)` | the owner of the truck | Records the next stage (`picked_up` -> `in_transit` -> `arrived`). The match must be accepted, the payment must be paid and held, and the stage must be exactly the next one. |
   | `confirm_delivery(uuid)` | the farmer who owns the load | Records `delivered` and releases the money (`payout_status` `released`, `released_at` now) in the same transaction. The load must have arrived. |
   | `report_problem(uuid, text)` | the farmer who owns the load | Records `disputed` and puts the payment on hold (`payout_status` `disputed`). Only between `picked_up` and `delivered`, and the note is required. |

   After a dispute the shipment is frozen: `advance_shipment` and
   `confirm_delivery` both refuse with a clear message. The
   `shipment_events` table is published to `supabase_realtime`, so the
   shipment page can follow the events live.

   The RLS of `shipment_events` after 006: only the farmer of the load and the
   owner of the truck may read the events, and the signed-in users have no
   insert, update or delete privilege at all. The events are written by the
   three functions above only.

   WARNING: never run `ALTER TABLE ... FORCE ROW LEVEL SECURITY` on `matches`,
   `trips`, `loads` or `trucks`. The RLS helpers rely on the table owner
   bypassing RLS to break the cycle between those policies; forcing RLS makes
   them recurse infinitely.

   The RLS rules after 004:

   | Table | Who may read | Who may write |
   | --- | --- | --- |
   | `matches` | the farmer who owns the load, the owner of the trip | insert: the farmer, for their own open load and a trip that fits it, always as `pending`; delete: either side, while the request is `pending` or `declined`. There is no update policy: a status only changes through `accept_match()` / `decline_match()`, so their checks cannot be skipped. |
   | `trips` | the owner, a farmer with a match on the trip, everyone for open trips (the table holds no owner data) | the owner |
   | `loads` | the farmer who owns it, the owner of a truck the load was requested on | the owner |

   The unique `(load_id, trip_id)` constraint became a partial unique index
   over the live requests only, so a farmer can ask a truck again after the
   owner declined.

7. `007_admin.sql` — the admin area. It adds the `admins` table (a user id
   that points at `auth.users`), the `admins` table is readable by nobody
   through the API, and `is_admin()` (a security definer function) tells the
   app whether the signed-in user is one of them. The admins get a select
   policy -- and nothing else -- on `profiles`, `trucks`, `trips`, `loads`,
   `matches`, `payments`, `payment_events`, `shipment_events` and
   `truck_load_types`.

   It also audits the `profiles` update policy of 001_init.sql. That policy
   only said *which row* a user may update (`auth.uid() = id`), never *which
   columns*, so a signed-in user could change their own `profiles.role` (the
   check constraint still kept 'admin' out). The fix is a column level grant:
   the table level update privilege is taken away from the signed-in users and
   only `full_name` and `phone` are given back, so an update that touches
   `role` is refused by Postgres. Migration 009 adds `bio` and `avatar_path`
   to that same column list; `role` stays out.

   The `admin_actions` table is the audit log: the signed-in users keep the
   select privilege (and only that), so it is append only. Two security
   definer functions do the work:

   | Function | Who may call it | What it does |
   | --- | --- | --- |
   | `resolve_dispute(uuid, text, text)` | an admin | The payment must be `disputed`. The money is released to the truck owner (`released`, with `released_at`) or refunded to the farmer (`refunded`), and the decision and the note are written to `admin_actions` in the same transaction. |
   | `admin_overview()` | an admin | The json of the overview page: the users by role, the loads, trips and matches by status, the shipments by the stage they are at and the money in kobo (`paid`, `held`, `released`, `refunded`, `disputed`). |

   The role of a user is never changed by this migration: 'admin' is not a
   value of `profiles.role`, and neither the signup form nor the signup
   metadata can produce an admin.

8. `008_cost_sharing.sql` — the fair cost sharing. It adds
   `trips.full_truck_price` (numeric, null, more than zero: the price of the
   whole route with a completely full truck) and `matches.price_breakdown`
   (jsonb: a snapshot of how the price was worked out, so a later change
   never rewrites the history of a shipment).

   `set_agreed_price(uuid, numeric, jsonb)` is replaced: it is still security
   definer with `search_path = public` and the `auth.uid()` guards, it now
   stores the breakdown, and it refuses a price above the `full_truck_price`
   of the trip when the trip has one. A trip without one keeps the old
   behaviour.

   `get_open_trips()` is dropped and made again, because the type of what it
   returns changed: it also returns the `full_truck_price`, the
   `truck_capacity_kg` and the `accepted_load_count` of the trip, so the
   farmer can see the share of the price their load would pay and how full
   the truck already is.

   The signed-in users may not write the breakdown themselves: the table level
   insert privilege on `matches` is taken away and only `load_id`, `trip_id`,
   `offered_price` and `status` are given back, so a farmer cannot write a
   breakdown of their own.

   The migration is safe to run again: every statement either checks whether
   it has already been done or replaces what it replaces.

9. `009_avatars.sql` — the profile photo and the driver profile. It adds
   `profiles.avatar_path` (text, null: the object path inside the bucket) and
   `profiles.bio`, and copies any value an earlier partial migration stored in
   `avatar_url` into `avatar_path`. It extends the column-level update grant
   to `full_name`, `phone`, `bio` and `avatar_path`; `role` stays out, so the
   users still cannot promote themselves.

   It creates the public `avatars` bucket with a 2 MB limit and the
   `image/jpeg`, `image/png` and `image/webp` types. The storage policies let
   everybody read, and let an authenticated user insert, update and delete
   only under `auth.uid()::text || '/%'`, so nobody can replace another
   person's photo. The bucket name is the one constant in
   `lib/avatar/constants.ts`; the migration uses the same name and upserts the
   bucket settings, so it is safe to run again. `scripts/setup-avatars-bucket.ts`
   (`npm run setup:avatars`) creates or updates the bucket through the
   service-role key of `.env.local`; the policies still have to be applied with
   this migration in the Supabase SQL editor.

   It also drops and recreates `get_open_trips()` and `get_trip_driver()` so
   they return the driver's `avatar_path` (the app turns the path into the
   public URL) together with the driver's name, phone and bio. The migration
   is safe to run again.

10. `010_profile_and_vehicle_details.sql` — the Edit profile modal. It adds
    `profiles.business_name`, `profiles.home_state` (a check against the
    Nigerian state list) and keeps `profiles.bio` at 200 characters at most
    (a `NOT VALID` check, so an older longer bio never makes the migration
    fail). The column-level update grant becomes exactly `full_name`, `phone`,
    `avatar_path`, `business_name`, `home_state` and `bio`; `role` stays out.

    It adds `trucks.vehicle_type` (pickup, box truck, flatbed, tipper,
    refrigerated, livestock carrier or other), `trucks.make_model` and
    `trucks.year` (1980 to 2100). Two security definer functions are added:
    `update_truck_details(uuid, text, numeric, text, text, integer, text[])`
    verifies the owner, locks the plate, capacity and load types while a paid
    shipment is picked up, in transit or arrived, refuses a capacity below the
    kilogrammes already booked on an upcoming trip, refuses removing a booked
    load type, adjusts the remaining capacity of the open trips by the same
    difference and replaces the load types, all in one transaction.
    `delete_truck(uuid)` refuses a truck with an open trip or a shipment in
    progress and explains why. The load type argument is `text[]` because
     `load_types.id` is text (`fresh_produce`, ...) in this project. Both
     functions pin `search_path = public`, guard `auth.uid()`, revoke execute
     from public and grant it to authenticated. The migration is safe to run
     again.

11. `011_marketplace.sql` — the marketplace and two-way booking. It adds
    `matches.initiated_by` (`farmer` / `truck_owner`, default `farmer`), so
    every existing row stays a farmer request, and `created_at` to `trips` and
    `loads` for the "newest" sort; it adds the `(status, departs_at)` and
    `(status, deadline)` indexes.

    The boards read through two security definer functions,
    `board_trips(p_origin, p_destination, p_load_type, p_from, p_to, p_sort,
    p_limit, p_offset, p_mine)` and `board_loads(...)`. They return only the
    non-private fields: the route, the times, the capacity, the load types,
    the full-truck price, the accepted load count, whether the row is the
    caller's own, and the other party's display name, business name, home
    state and avatar path. They never return a phone number, a plate number,
    an email or an owner id. `p_load_type` is text (not uuid) because
    `load_types.id` is text. They also return a total count for the 12-a-page
    pagination. `marketplace_trip_detail(uuid)` and
    `marketplace_load_detail(uuid)` return the same safe fields for one open
    row, with the full description for a load.

    `offer_trip_for_load(p_trip_id, p_load_id, p_price, p_breakdown)` lets a
    truck owner offer one of their own open, future trips for an open load.
    The price must be more than zero and never above the trip's
    `full_truck_price`; the function refuses a duplicate live request or
    offer and writes `initiated_by = 'truck_owner'`.

    `accept_offer(uuid)` and `decline_offer(uuid)` are for the farmer who owns
    the load. The shared booking checks live in `book_pending_match(uuid)`,
    which locks the match, the trip and the load, re-checks the load type the
    truck carries, the remaining capacity and the mixing rules, then writes
    the accepted status and adjusts the capacity. `accept_match(uuid)` and
    `accept_offer(uuid)` both call it, so the two acceptance paths can never
    drift apart. Route and deadline stay the owner's decision, not database
    rules. The internal function is not executable by the signed-in users.

    The `matches insert` policy is relaxed to the ownership and open-trip
    checks only, so a farmer may ask a truck even when the fit warns about the
    capacity, the load type, the route or the deadline; the impossible
    acceptance is stopped later by `book_pending_match()`. The farmer still
    cannot write `initiated_by` or a breakdown from the browser.

    `counterparty_contact(uuid)` returns the other party's name and phone only
    when the caller is the farmer or the truck owner of that match and its
    status is `accepted`; otherwise it returns nothing.

   The migration is safe to run again.

12. `012_privacy_contacts.sql` — closes the contact leak of the candidate
    trips. `get_open_trips()` returns the driver's name, business name, home
    state, avatar path and bio, but no phone number, no plate number and no
    email; any signed-in user may still call it. `get_trip_driver()` keeps the
    name, avatar and bio for an open trip, and returns `driver_phone` and
    `truck_plate` only when the caller is the farmer or the truck owner on an
    **accepted** match for that trip, or an admin. The read policies on
    `profiles` and `trucks` are re-asserted as owner-only (the admin read
    policies stay), so a browser cannot read another user's phone or plate
    directly. A new `farmer_requests()` function returns the caller's own
    matches with the truck capacity and the full-truck price the system quote
    needs, without handing the browser a direct read of another owner's truck
    row; it returns no phone, plate, email or owner id. The migration is safe
    to run again.

13. `013_marketplace_duplicates.sql` — stops the same trip, load or plate
    number being posted twice. It cleans the duplicate OPEN trips in groups of
    the same truck, origin, destination, via states and departure: it keeps
    the trip that has matches (otherwise the earliest created one) and cancels
    only the other trips that have no matches. It does the same for duplicate
    OPEN loads (farmer, type, weight, route and deadline), keeping the load
    with matches. A duplicate truck plate (case-insensitive and trimmed) keeps
    the earliest truck and deletes an extra one only when it has no trips.

    Then it creates three prevention indexes: a partial unique index on
    `trips (truck_id, origin, destination, via_states, departs_at)` where
    `status = 'open'`, a unique index on
    `trucks (lower(btrim(plate_number)))`, and a partial unique index on
    `loads (farmer_id, load_type_id, weight_kg, origin, destination,
    coalesce(deadline, 'epoch'))` where `status = 'open'`.

    A group with more than one matched trip or load is left completely
    untouched, the affected index is **skipped**, and a notice lists the group
    so the owner can decide. A duplicate plate number whose extra truck has a
    trip is also left alone and skips the plate index. Nothing with a match or
    a trip is ever deleted. The migration is safe to run again.

14. `014_auto_approve_payouts.sql` — approves the payout of a load that
    arrived when the farmer neither confirms nor reports a problem within 3
    days. A trigger writes the deadline to `payments.auto_approve_at` when
    the load is marked as arrived, counted from the arrival or the planned
    departure, whichever is later. `approve_overdue_payouts()` runs every
    hour through `pg_cron`, takes the same lock as `confirm_delivery()` and
    `report_problem()`, and writes the `delivered` event without an actor
    and with a note. No user of the app can call it. Run it before deploying
    the code: the shipment page reads the new column. It only records the
    decision, no money moves. The migration is safe to run again.

15. `015_protect_payments.sql` — a match with a payment can no longer be
    deleted, and neither can the load, trip or truck behind it. Before this,
    deleting one of them silently deleted the payment record as well. The
    migration is safe to run again.

16. `016_notifications.sql` — the SMS queue. Triggers on `matches`,
    `payments` and `shipment_events` write one row per event to
    `notifications`, and an hourly job queues a reminder in the last day
    before an automatic payout. A failure to queue never undoes the booking
    or the payment. `claim_notifications()` (service role only) hands out the
    waiting rows: 3 tries at most, 10 minutes apart, nothing older than a
    day. The texts are in `lib/notifications/messages.ts`, Termii is in
    `lib/notifications/termii.ts`, and the setup is in
    `docs/sms-notifications.md`. The migration is safe to run again.

## Conventions

- **Server Actions** for every write (`lib/actions/*`), called from client
  components through `useActionState`; all validation and ownership checks
  happen on the server. Reads live in `lib/queries/*`.
- **Pure modules** for everything that can be worked out without a database:
  the matching engine, the shipment stages, the admin summary, the demo plan
  and the pricing (`lib/pricing/`). They take the numbers they need as
  arguments, so they can be unit tested and reused by the demo.
- **Plain CSS** in `app/globals.css` for the app, using the existing custom
  properties; class names like `.section`, `.card-row`, `.grid-2`. The public
  landing page is the one exception: it keeps its own isolated CSS Modules and
  landing tokens under `app/components/landing-v2/`, so its visual identity
  cannot leak into any other page.
- **Visual design**: all new styling work on the app pages must follow
  `DESIGN.md`. It holds the palette, type roles and scale, spacing and radius
  tokens, the reusable classes (`.btn`, `.badge`, `.chip`, `.surface`,
  `.stack`, `.bento` and the tiles) and the rules for restyling the remaining
  pages. Old class names are kept working while pages are converted. The
  landing page is deliberately exempt: it has its own haze, chalk, indigo,
  tomato and moss palette, Archivo type and scoped navigation rules.
- **Display name**: the pure module `lib/profile/display-name.ts` decides the
  name a signed-in user is shown. It returns `profiles.full_name` when it is
  non-empty and is not just the role label (`Farmer` / `Truck owner`), then the
  part of the user's email before the `@`, then `there`. The two overview
  greetings, the navigation bar and the profile card all use it, so an account
  whose name was never saved no longer greets the user with the role.
- **RLS** is the real access control: every table has RLS on, policies check
  `auth.uid()` ownership, and inserts use `WITH CHECK` against the *related*
  row (a truck, a load) — never against the row being inserted.
- Every new file starts with a one-line comment saying what it does.
- Errors are shown to the user in full: table, action, message, code, details
  and hint.
- Secrets live in `.env.local` and nowhere else. `PAYSTACK_SECRET_KEY` and
  `SUPABASE_SERVICE_ROLE_KEY` are read on the server only; `lib/supabase/admin.ts`
  and `lib/payments/paystack.ts` import `server-only` so they can never reach
  the browser. Money is written only through the service-role client, because
  the payment tables deliberately give the signed-in users no write privilege.
- The amount a farmer pays is always read from the database
  (`matches.agreed_price`), never from the browser.
- The public demo writes nothing and reads no app data: it runs the pure
  engine on the sample data of `lib/demo/sample-data.ts`, in the browser, with
  the dates computed on the client so there is no hydration warning. The
  public landing page writes nothing; it reads only the session and the role
  of the visitor (and `is_admin()` for an admin) to choose its buttons.
- The map is the one piece of the browser that needs a library: it is loaded
  with `next/dynamic` and `ssr: false` (`app/components/route-map-client.tsx`
  wraps `app/shipments/[matchId]/route-map.tsx`), so Leaflet never runs on
  the server. The map reads nothing from the database and adds no table: the
  stage comes from the same timeline the page already shows.

## Built so far

- Auth: sign-up with role, sign-in, sign-out, session refresh, route
  protection, role-based dashboards.
- Truck owner: add truck (plate, capacity, load-type checkboxes), list trucks
  with capacity and load types, delete truck, post trip (truck, route,
  departure; remaining capacity set from the truck), list trips, cancel trip.
- Farmer: post load (type, description, weight, route, deadline), list loads
  with status, cancel load.
- Farmer dashboard layout: `app/components/dashboard-shell.tsx` is the shared
  title row, section sidebar and content area, used by `app/farmer/layout.tsx`
  and `app/truck-owner/layout.tsx`. The farmer sections are Overview,
  My loads, Requests and Shipments; the active section is marked with
  `aria-current="page"`, and on 768px and narrower the sidebar becomes a
  horizontally scrollable tab bar above the content. The overview shows the
  welcome, the Post a load button, the stat cards (open loads, pending
  requests, shipments in progress, delivered and the money held in escrow in
  naira), the action needed (Pay now on an accepted unpaid request and a
  confirm link on an arrived shipment) and the recent activity. The welcome
  reads "Welcome, <name>" through `displayName()`, so an account without a
  saved name shows the email prefix, not the role. My loads filters by status
  through the query string and keeps Find trucks and Cancel; Requests keeps the
  status badges, the quote and Pay now; Shipments keeps the stage badge, the
  payout state and the Track shipment link.
- Farmer summary: the pure module `lib/farmer/summary.ts` turns the loads,
  matches, payments and shipment stages into the counts, the action-needed
  items and the activity, with unit tests for empty data, the money in kobo
  versus naira and the latest stage of a shipment. The query module
  `lib/queries/farmer-summary.ts` reads only the rows the farmer is allowed to
  see under RLS.
- Truck owner dashboard: `app/truck-owner/layout.tsx` puts the same shared
  shell around the owner sections Overview, My trucks, Trips, Requests and
  Shipments. The overview shows the welcome and the Post a trip button, the
  stat cards (trucks, open trips, pending requests, shipments in progress,
  delivered, money secured and money released in naira), the action needed
  (Accept and Decline on a pending request, an Update shipment link on a paid
  shipment that still needs its next stage) and the recent activity. The
  welcome uses the same `displayName()` rule as the farmer overview. My trucks
  keeps the fleet, the delete buttons and the Add a truck link; Trips keeps the
  status filter through the query string, the route, the departure, the fill
  meter, the sharing loads, the earnings so far, the potential earnings and
  Cancel; Requests keeps every pending, accepted and declined request with its
  quote and breakdown; Shipments keeps the stage badge, the payout state and
  the Update stage link. The profile card and its Edit profile modal (with the
  Profile and Vehicles tabs) live on the overview.
- Truck owner summary: the pure module `lib/truck-owner/summary.ts` turns the
  trucks, trips, matches, payments and shipment stages into the overview
  numbers, the action-needed items and the activity, with unit tests for empty
  data, the money in kobo versus naira, the latest stage of a shipment and the
  stage the owner still has to mark. The query module
  `lib/queries/truck-owner-summary.ts` reads only the rows the owner is allowed
  to see under RLS. The owner request query now returns the declined requests
  too, so the Requests page can show the whole history.
- Shared: `NIGERIAN_STATES` (36 states + FCT), state dropdowns, date/number
  formatting.
- Matching: a pure engine (`lib/matching/engine.ts`) ranks the open trips for
  a load and explains every rejection; the farmer asks a truck from
  `/farmer/loads/[id]` and the truck owner accepts or declines the request
  through the database functions. The engine has one source of truth: the
  five checks (the cargo type, the space, the route, the deadline and the
  loads already on board) are made by `explainTrip(load, trip, compatibility)`,
  which returns them in order as `{ key, label, passed, detail }`. The
  rejection of a trip is the detail of the first check that fails, so
  `findMatches()` and `explainTrip()` can never disagree.
- Payments: the farmer pays for an accepted request on the Paystack checkout
  (`startPayment`), the money is held until the delivery is confirmed, and the
  truck owner sees whether the payment has come in. The webhook
  (`/api/paystack/webhook`) checks the signature of every event and is
  idempotent; `npm run test:webhook -- <reference>` sends a signed sample
  event to the local webhook.
  The webhook answers 200 for an event it handled (or one it handled
  already), 401 for a bad signature and 500 for a real processing failure
  (the database is not reachable, the event cannot be stored). A signed event
  about a reference that is not one of our payments is neither: it is stored
  in `payment_events`, warned about with `console.warn` and answered with
  200, so Paystack does not retry it for ever. `markPaid()` reports that case
  with `notFound: true`.
- Shipment tracking: the truck owner marks the load as picked up, in transit
  and arrived, in that order and only while the payment is held. The farmer
  confirms the delivery (which releases the money) or reports a problem
  (which disputes the payment and freezes the shipment). `/shipments/[matchId]`
  shows the route, the load, the price, the payment state and a timeline of
  every stage; the timeline follows the events over Supabase Realtime. The
  stage order and the permissions live in the pure module
  `lib/shipments/stages.ts`.
- Admin area: `/admin` with the overview cards and the open disputes,
  `/admin/shipments` with the filters, the search and the paging,
  `/admin/shipments/[matchId]` with the parties, the payment, the timeline and
  the resolution of a dispute (release or refund, with a note and a
  confirmation step), `/admin/disputes` and `/admin/log`. Only the users in
  the `admins` table may use it, and the check runs on the server on every
  request. The numbers of the overview are turned into the numbers that are
  shown by the pure module `lib/admin/summary.ts`.
- Public landing page: `/` is the landing page for everybody, signed in or
  not. It has its own isolated visual identity in
  `app/components/landing-v2/` (CSS Modules, an Archivo variable-width
  headline face and landing-only tokens on the `.landing` wrapper; no other
  page is affected). The page is a typography-led hero with the headline "Find
  a truck going your way.", the plain promise and the session buttons, beside
  a large consignment-note fit ticket. The ticket plays once (about three
  seconds): the five real checks tick off in moss and a Matched stamp appears;
  with prefers-reduced-motion the final state is shown at once. Below it are a
  single route line for the three steps (horizontal on desktop, vertical on
  phones), an asymmetric five-tile bento (fit checks, a worked price example,
  the solid indigo payment-held tile, stage-by-stage tracking and the two
  audiences) and a closing call to action. The tracking island is the only
  below-the-fold client component; it is code-split with `next/dynamic` and
  mounted by the reusable `LazyMount` IntersectionObserver helper, with an
  equal-sized placeholder so nothing jumps. The buttons are Try the demo /
  Create an account / Log in when logged out, and Go to my dashboard / Try the
  demo when logged in. The dashboard button is worked out by role (farmer,
  truck owner or admin). The navigation is made quiet on this page only with a
  scoped `body:has(.landing)` rule; its links, behaviour and accessibility are
  unchanged.
- Public demo: `/demo` runs the real engine on sample data, in the browser,
  and saves nothing. The visitor picks the farmer or the truck owner side.
  The farmer fills in the sample load, presses "Find a truck" and watches
  every truck being checked one by one, the checks ticking off in order and
  the rejected trucks crossed out with their reason, until the matches are
  ranked. The button "Skip animation" shows the result at once and the
  visitors who ask for reduced motion get no animation at all. After that
  the journey of the load is simulated one step at a time (the request, the
  acceptance, the payment, the pick-up, the trip, the arrival, the delivery
  and the release of the money) with the same stages and the same timeline
  component as the real shipment page, with made-up timestamps and a
  "demo payment, no real money" label.
- The sample data of the demo lives in `lib/demo/sample-data.ts`
  (`buildDemoData(now)`): a farmer load, seven trucks (one that fits
  directly, one that passes through, one without the cargo type, one that is
  too small, one that goes the wrong way, one that leaves too late and one
  that already carries livestock) and the trip and the loads of the truck
  owner. Every date is an offset from the moment the demo starts. The order
  of the matches and the reasons of the rejections are covered by the tests,
  so the demo cannot break quietly when the engine changes. `lib/demo/plan.ts`
  turns the engine into the list of steps the demo walks through.
- Stage-based route map: the shipment page, the admin shipment page and the
  demo journey simulator draw the route of a trip on a map (Leaflet with the
  OpenStreetMap tiles): the line of the trip, a pin on the origin, on every
  state it passes through and on the destination, and a truck marker that
  moves to the place of the stage the shipment is at. The position is
  **stage-based, not live GPS**: there is no location table, no ping from the
  driver and no new database table. The map is a client component that is
  loaded with `next/dynamic` and `ssr: false`, because Leaflet needs the
  window object. The pure modules behind it are `lib/geo/state-coordinates.ts`
  (the capital of every state, typed by `NIGERIAN_STATES`, with a table of
  city aliases) and `lib/geo/route.ts` (`buildRoute()` and
  `positionForStage()`), both covered by unit tests. The default Leaflet
  markers are broken by a bundler, so the icons are served from
  `public/leaflet` and the OpenStreetMap attribution is shown on every map.
- Fair cost sharing: a trip may carry a `full_truck_price`, the price of the
  whole route with a completely full truck, and every load on that trip pays
  its fair share of it. The share is `floor(full_truck_price x
  (load_weight / truck_capacity) x (load_km / route_km))`, rounded down to
  the nearest naira, never below the minimum charge (1,000) and never above
  the full-truck price. The pure module `lib/pricing/share.ts` works it out,
  `lib/pricing/quote.ts` attaches a quote and a breakdown to the matches of a
  load and `lib/pricing/breakdown.ts` keeps the snapshot that is stored with
  the match. The matching engine is not changed by it: `findMatches()` still
  ranks and rejects exactly as before, and a trip without a full-truck price
  keeps the old flow where the farmer offers a price and the owner agrees
  it. The truck owner never types the price of a priced trip: the server
  works it out again from the database at the moment of the acceptance, the
  farmer sees it on the load page, and the database caps it.
- Marketplace and two-way booking: `/marketplace` sends each role to its board.
  `app/marketplace/layout.tsx` puts the two tabs (Available trucks and Loads
  waiting) in the shared dashboard shell; every board passes its filters, sort
  and page through the query string (12 cards a page) and the pure module
  `lib/marketplace/filters.ts` validates them. The trucks board shows the
  owner's photo or initials, name, business and home state, the route as a
  mini line, the relative and exact departure, a fill meter, the vehicle type,
  the load types, the full-truck price and a "Yours" tag. The loads board shows
  the farmer's photo, name and farm name, the load type, the weight, the route,
  the relative and exact deadline and a "Yours" tag. When a farmer picks one of
  their open loads (or a truck owner picks one of their open trips) the choice
  lives in `for_load` / `for_trip`, is shareable, and every card shows the fit.
  The pure module `lib/marketplace/fit.ts` turns `explainTrip()` into the five
  badges (Load type, Capacity, Route, Deadline, Mixing), the verdict "Good
  fit", "Partial fit" or "Mismatch" and the plain-English reasons; the price
  rule lives in `lib/marketplace/price.ts` (the existing `computeQuote` when
  the route is covered and the trip has a full-truck price, otherwise a typed
  price above zero and never above the full-truck price). The detail pages
  reuse the route map, show the full check list and allow a request or an
  offer without blocking a mismatch; the database still refuses an impossible
  acceptance. A live request or offer is shown as its status instead of the
  button. The farmers' Requests page lists the offers from drivers with the
  fit, the price, Accept and Decline, and pending offers also appear in the
  farmer overview "Action needed"; the truck owners' Requests page lists the
  offers they sent with their status and a Cancel button. After acceptance the
  shipment page and both Requests pages show the other party's name and phone
  through `counterparty_contact()`, while the existing Pay now flow is
  unchanged. A pending request or offer can be withdrawn with the existing
  delete policy. The nav and its tests add Marketplace for farmers and truck
  owners only.
- Contact privacy: a driver's phone number and plate number are not part of
  the candidate list. `get_open_trips()` shows the name, business name, home
  state, photo and bio only; `get_trip_driver()` adds the phone and the plate
  only to the other party of an accepted match (and to an admin), so the
  driver card on `/farmer/loads/[id]` has no call button before a booking and
  the shipment page has it after acceptance. The farmer Requests page reads
  the truck capacity through `farmer_requests()`, so every request shows its
  system quote and the lines that explain it.
- Duplicate trips, loads and plates: the pure module
  `lib/trips/duplicates.ts` decides whether a new trip is the same truck on the
  same route within 60 minutes of an existing open trip (`findNearDuplicate`).
  `postTrip` asks the database for the nearby open trips, refuses the
  near-duplicate with "You already posted this trip", and lets the partial
  unique index catch an exact duplicate (error code 23505, shown with the same
  friendly message). `postLoad` and `addTruck` also catch 23505. The trip,
  load and truck forms use `PendingSubmitButton` (`useFormStatus`) with a
  synchronous submit lock, so a double click cannot post twice; a successful
  trip or load redirects to the owner's Trips list or the farmer's Loads list,
  and the new-truck form returns to the fleet. After a trip is posted,
  `revalidatePath` clears `/marketplace`, `/marketplace/trucks` and
  `/marketplace/loads`, so a prefetched board cannot keep hiding it; the
  owner's own row is tagged "Yours" by `board_trips()`.
- Nigeria wall-clock dates: the date and datetime-local values are read as
  Nigerian time (UTC+1) by `parseDateTimeInput` / `parseDeadlineInput` in
  `lib/actions/helpers.ts`, not as the server's timezone. A trip typed for
  10:00 in Lagos is stored as 09:00 UTC on any server, so the board's
  `departs_at > now()` test does not move a departure by the server's offset.
  The conversion has unit tests.
- Shared navigation and readable light theme: `app/components/site-nav.tsx`
  reads the session on the server and renders `app/components/site-nav-menu.tsx`
  from the root layout, so every page has the same sticky bar. The name and the
  initials beside the avatar come from `displayName()`, so a missing saved name
  falls back to the email prefix instead of an empty label. The links come
  from the pure module `lib/nav/links.ts`: Home is the first link for every
  state, so a logged-out visitor sees Home / Try the demo / Log in / Sign up,
  a farmer or a truck owner sees Home / Dashboard / Try the demo / Log out,
  and an admin sees Home / Admin / Shipments / Disputes / Log / Try the demo /
  Log out. The brand always goes to `/`, the current page is marked with
  `aria-current="page"`, the mobile menu (768px and narrower) closes on a link,
  a route change, Escape and an outside click, and the bar sits above the
  Leaflet panes with a skip link and visible focus outlines. The app is forced
  to a light colour scheme in `app/globals.css`, so no page can fall back to
  dark text on a dark background.
- Edit profile modal: the profile card on `/farmer` and `/truck-owner`
  (`app/components/my-profile.tsx`) has one **Edit** button that opens
  `app/components/edit-profile-modal.tsx`, a native `<dialog>` shown with
  `showModal()`. It has a dark backdrop, a close button, Escape and backdrop
  close, a scroll lock, returns the focus to the Edit button and asks before
  closing when either tab has unsaved changes. On 640px and narrower it becomes
  a full-screen sheet. The old inline name/phone form and photo/bio form were
  removed, so the modal is the only way to edit.
- Profile tab (both roles): `app/components/edit-profile-panel.tsx` holds the
  photo (choose, preview, save and **Remove photo**, which deletes the file and
  clears `avatar_path`), full name, phone, home state, farm name (labelled
  **Farm name** for a farmer and **Company or business name** for a truck
  owner) and a 200-character bio with a live counter. The "What others will
  see" preview updates as the fields change. The helper text matches the real
  behaviour: a truck owner's name, phone, photo, bio and trip plate are shown
  to farmers, a farmer's card is not shown to truck owners, and admins can see
  both names and phones on a shipment. `business_name` and `home_state` are
  saved but not shown to other people yet.
- Profile validation and save: `lib/profile/validate.ts` is the one validator,
  used by the client and by `updateProfileDetails` in `lib/actions/profile.ts`.
  The action verifies the signed-in user, validates on the server, uploads the
  new photo to `avatars/<user id>/avatar-<timestamp>.<ext>`, refuses a path
  that does not start with the user's own id, checks for the missing bucket,
  saves `full_name`, `phone`, `bio`, `business_name`, `home_state` and
  `avatar_path`, removes the old file, shows field-level errors and a success
  message and calls `router.refresh()`. The role is never written and the
  column grant still leaves it out.
- Vehicles tab (truck owners only): `app/components/edit-vehicles-panel.tsx`
  lists the owner's trucks as selectable cards and edits the selected one
  (plate, vehicle type, make and model, year, capacity and load types),
  reusing the add-truck form logic and `lib/trucks/validate.ts`. **Add a
  vehicle** uses the existing `addTruck` action and validation; **Delete this
  vehicle** has a confirmation step and calls `deleteTruck`. Every field is
  saved through `saveTruckDetails`, which calls the
  `update_truck_details()` database function, so the ownership checks, the
  shipment lock and the booking rules cannot be skipped. The pure module
  `lib/trucks/change-rules.ts` works out which fields are blocked and why; the
  blocked fields are disabled with the reason and mirror their values in
  hidden inputs so they are still submitted. `lib/queries/profile-editor.ts`
  reads the trucks, trips, booked kilogrammes and the shipment state the rules
  need.
- Profile photo display: the card and the navigation bar show the photo
  through its public URL (`lib/avatar/path.ts`), with the user's initials in a
  circle when there is no photo. Because the path is in the database and the
  bucket is public, a refresh, a new login and another device show the same
  photo. The bucket name lives in one place, `lib/avatar/constants.ts`. If the
  bucket is missing the action logs the real storage error for developers and
  tells the user "Photo storage is not set up yet."; any other upload error is
  shown with its real text.
- Whole-number form inputs: `lib/forms/number-props.ts` is the one source of
  the browser props and the server parsing for every price, weight, capacity
  and year field. Money is a whole naira amount (`min=1`, `max=1,000,000,000`,
  `step=1`, `inputMode="numeric"`), weight and capacity are whole kg (`min=1`,
  `step=1`, capacity up to 60,000 kg) and a vehicle year is 1980 to 2100 in
  steps of one. The forms spread `MONEY_INPUT_PROPS`, `WEIGHT_INPUT_PROPS`,
  `CAPACITY_INPUT_PROPS` and `YEAR_INPUT_PROPS`, so no field can drift back to
  a `step` that rejects a normal value. The server actions use the same
  constants and `parseNumberInRange` / `parseOptionalNumberInRange`, which
  strip pasted spaces and thousands separators (`25,000` and `25 000` become
  25000) and return a clear message for a value that is empty, not a number,
  not whole or outside the range. The full-truck price cap and the
  `full_truck_price` database rule are unchanged, and the truck validation
  (`lib/trucks/validate.ts`) uses the same capacity and year limits. The pure
  helper has unit tests in `lib/forms/number-props.test.ts`.
- Responsive layout: `app/globals.css` is the one place for the rules that
  stop any page from scrolling sideways. Every element is `box-sizing:
  border-box`; text containers use `overflow-wrap: anywhere`; flex and grid
  children that hold text have `min-width: 0`; grids use
  `minmax(min(100%, …), 1fr)`; images, SVG, video and the Leaflet maps are
  `max-width: 100%` with a responsive height; wide tables live in
  `.table-scroll` with `overflow-x: auto`; fonts and spacing use `clamp()`; tap
  targets are at least 44px; and the mobile-first breakpoints are 480, 768,
  1024 and 1280px. `html`/`body` use `overflow-x: clip` only as a last safety
  net after the root causes are fixed, so the sticky nav keeps working. Every
  success, error, warning and info message is the shared
  `app/components/form-message.tsx` (icon + text, `role="alert"` for errors
  and `role="status"` for success, long text wraps), used by every form and
  page; there is no ad hoc `.alert` markup left. `scripts/check-overflow.ts`
  (`npm run check:overflow`, Playwright as a dev dependency) opens `/`, `/demo`,
  `/login` and `/signup` at 320, 375, 768, 1024 and 1440px and fails when
  `document.documentElement.scrollWidth` is greater than `clientWidth`, printing
  the overflowing elements. It also injects a 300-character message, a UUID and
  a long email into the message component, a card and a badge, so the wrapping
  rules are checked even when the page text is short.
- Not built yet: messaging, receipts.

## Deployment and security

- `.env.example` lists every variable of the project with a short comment
  and no values: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`, `NEXT_PUBLIC_APP_URL`
  and `DEMO_PASSWORD`. `.gitignore` keeps every `.env*` file out of the
  repository and lets only `.env.example` through.
- The two secrets (`SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`) are
  read in `lib/supabase/admin.ts` and `lib/payments/paystack.ts` only. Both
  files import `server-only`, so they can never reach a client component.
  Neither secret is ever prefixed with `NEXT_PUBLIC_`, and neither is ever
  written to a log.
- `next.config.ts` sends three security headers with every response:
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and
  `Referrer-Policy: strict-origin-when-cross-origin`. They do not affect
  the Paystack redirect or the Supabase Realtime websocket.
- `.github/workflows/ci.yml` runs `npm ci`, `npx tsc --noEmit`, `npm test`
  and `npm run build` on every push and every pull request. The build step
  uses placeholder values only, because the build never talks to Supabase or
  Paystack.
- `scripts/setup-avatars-bucket.ts` (`npm run setup:avatars`) reads the URL and
  the service-role key of `.env.local`, refuses to run without the URL, creates
  the avatar bucket when it is missing or updates its settings when it is
  there, then lists the buckets and prints whether it exists and with which
  settings. It never prints the key and it is idempotent. The storage policies
  are applied only by `supabase/migrations/009_avatars.sql` in the SQL editor.
- `scripts/seed-demo.ts` (`npm run seed:demo`) creates the two demo
  accounts, their profiles, one truck, one open trip and one open load. It
  reads the service-role key and the URL of `.env.local` by hand and refuses
  to run when the URL is not a Supabase project, when the service-role key
  belongs to another project, when the environment points at another URL or
  when `DEMO_PASSWORD` is missing. It is idempotent and it never writes to
  the `admins` table, so it can never make an admin.
- `scripts/diagnose-trips.ts` (`npx tsx scripts/diagnose-trips.ts
  owner@example.com`) is a read-only Marketplace diagnosis. It reads the
  service-role key from `.env.local` and never prints it, counts the duplicate
  open trips by truck and route, compares them with `board_trips()`, and lists
  the trips of the given owner with the conditions the board applies. It only
  selects and calls read-only functions.
- The whole git history was scanned for keys, tokens and passwords: there is
  none in it.
- `README.md` is the case study of the project: the problem, the solution,
  the architecture, the engineering decisions, the data model, how to run it
  and an honest list of the known limitations.
