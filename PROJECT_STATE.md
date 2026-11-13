# Project State

## Tech stack

Next.js 16 (App Router, Turbopack, React 19, TypeScript strict), Supabase
(Postgres + Auth via `@supabase/ssr`), plain CSS in one file
(`app/globals.css`). No UI library, no ORM, no test runner. Commands:
`npm run dev`, `npm run build`, `npx tsc --noEmit`.

## Database (Supabase Postgres)

| Table | Purpose |
| --- | --- |
| `load_types` | Seeded list of cargo types (fresh produce, livestock, dry grains, chemicals). |
| `load_compatibility` | Which load types may share one truck. |
| `profiles` | One row per user: name, phone, role (`farmer` / `truck_owner`). Created by a signup trigger. |
| `trucks` | A truck: owner, plate number, capacity in kg. |
| `truck_load_types` | Which load types a truck may carry (many-to-many). |
| `trips` | A truck journey: route, departure, remaining capacity, status (`open`, `matched`, `in_progress`, `completed`, `cancelled`). |
| `loads` | A farmer's cargo: type, weight, route, deadline, status. |
| `matches` | A load paired with a trip. |
| `shipment_events` | Timeline entries on a match. |

## Routes

| Route | What it does |
| --- | --- |
| `/` | Redirects to `/dashboard`. |
| `/login` | Public sign-in form (server action). |
| `/signup` | Public sign-up form: email, password, name, phone, role. |
| `/dashboard` | Signed-in only; sends farmers to `/farmer`, truck owners to `/truck-owner`. |
| `/farmer` | Farmers only: post a load, list own loads, cancel a load. |
| `/truck-owner` | Truck owners only: add/delete trucks, post/cancel trips. |

`proxy.ts` (Next 16's middleware) keeps signed-out visitors on `/login` and
sends signed-in users off the auth pages. All three dashboard pages are
`force-dynamic`; `cacheComponents` is off so nothing is prerendered with a
stale session.

## Migrations (run in order in the Supabase SQL editor)

1. `001_init.sql` — tables, seed data, signup trigger, RLS policies.
2. `002_fix_rls.sql` — repairs `is_trip_owner` / `is_load_owner` (they
   referenced columns that do not exist), rewrites the `truck_load_types`
   policies to check truck ownership, adds the `trucks` delete policy.
3. `003_fix_rls_2.sql` — replaces the `trips` and `matches` insert policies
   (they checked a row that does not exist yet during an insert) and adds the
   missing `trips`, `truck_load_types` and `loads` delete policies.

## Conventions

- **Server Actions** for every write (`lib/actions/*`), called from client
  components through `useActionState`; all validation and ownership checks
  happen on the server. Reads live in `lib/queries/*`.
- **Plain CSS** in `app/globals.css` only, using the existing custom
  properties; class names like `.section`, `.card-row`, `.grid-2`.
- **RLS** is the real access control: every table has RLS on, policies check
  `auth.uid()` ownership, and inserts use `WITH CHECK` against the *related*
  row (a truck, a load) — never against the row being inserted.
- Every new file starts with a one-line comment saying what it does.
- Errors are shown to the user in full: table, action, message, code, details
  and hint.

## Built so far

- Auth: sign-up with role, sign-in, sign-out, session refresh, route
  protection, role-based dashboards.
- Truck owner: add truck (plate, capacity, load-type checkboxes), list trucks
  with capacity and load types, delete truck, post trip (truck, route,
  departure; remaining capacity set from the truck), list trips, cancel trip.
- Farmer: post load (type, description, weight, route, deadline), list loads
  with status, cancel load.
- Shared: `NIGERIAN_STATES` (36 states + FCT), state dropdowns, date/number
  formatting.
- Not built yet: matching a load to a trip, load/trip detail pages,
  messaging, payments.
