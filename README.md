# Naija Freight

**Freight matching for Nigeria — farmers post a load, truck owners post a trip, the app finds the truck that can actually carry it, and the money is only released when the load has been delivered.**

A case study of a production-shaped marketplace: Next.js 16 (App Router, React 19, TypeScript strict), Supabase (Postgres + Auth + Realtime) and Paystack, with the access control living in the database rather than in the browser.

---

## The problem

Nigeria moves a lot of freight by road, and most of it moves badly.

- **Trucks run half empty.** A truck owner who loads 20 tonnes of cement from Lagos to Kano and comes back with 20 tonnes of space left is losing money on every trip. There is no cheap way for that space to be sold.
- **Farmers lose days.** A farmer with 1,500 kg of tomatoes that must reach the market in six days has to phone around, argue with brokers, and accept whatever price is offered, because there is no reliable way to find a truck that is going that way anyway.
- **The brokers take the margin.** The information is scattered across phone calls, WhatsApp groups and roadside touts. The party with the least information — the farmer — pays for it.
- **Empty running is expensive.** A truck that runs empty costs fuel, wears out, and pays a driver for nothing. Filling the truck is the single biggest lever on the cost per tonne.

The load and the truck already exist. What is missing is the **matching**: knowing which truck is going the right way, at the right time, with the right kind of space, and being able to agree a price and pay for it safely.

## The solution

Naija Freight is a two-sided marketplace around one good idea: **a load can be matched to a trip that passes through the load's origin and destination, not only to a truck that starts and ends there.**

A farmer posts a load (type, weight, origin, destination, deadline). The app ranks every open trip against it and shows **every check it made and every reason for a rejection** — "this truck is not set up to carry livestock", "this truck only has 800 kg of space left but the load weighs 1,500 kg", "this trip goes the wrong way". A truck owner sees the requests on their trips and accepts them, and agrees the price.

The truck owner may put a **full-truck price** on a trip: the price of the whole route with a completely full truck. Every load then pays its **fair share** of it — its weight out of the capacity of the truck, times the part of the route it travels — so a farmer is charged for the space they take and the owner earns more the fuller the truck goes. A trip without a full-truck price keeps the old behaviour, where the farmer offers a price and the owner agrees it.

Farmers and truck owners can also meet in the **marketplace**: two boards of open trucks and open loads, with filters, a shareable "for which of my loads / trips" selection and a fit badge for every card. A farmer can ask a truck and a driver can **offer a trip for a load**; the farmer accepts or declines the offer, and both sides see the same booking rules.

Then the shipment is tracked stage by stage (`picked_up` → `in_transit` → `arrived` → `delivered`), the farmer pays through Paystack, **the money is held while the load is on the road** and is only released when the farmer confirms the delivery. If something goes wrong, the farmer reports a problem, the payment is frozen, and an admin resolves it — with an audit log of every admin action.

**The route of a shipment is drawn on a map** (Leaflet with the free OpenStreetMap tiles): the line of the trip, the origin, the states it passes through, the destination and the truck, which sits where the stage of the shipment says it should be.

There is also a **public demo** that runs the real matching engine, in the browser, on sample data. It saves nothing and needs no account.

### Live demo

> **Placeholder** — add the public URL of the deployment here, for example `https://naija-freight.vercel.app`. The public demo itself lives at `/demo`.

### Demo accounts

> **Placeholder** — add the accounts of the deployed demo here. They are created by `npm run seed:demo`.

| Role | E-mail | Password |
| --- | --- | --- |
| Farmer | *placeholder* | *placeholder* |
| Truck owner | *placeholder* | *placeholder* |

The seed script creates them idempotently, always with the password of `DEMO_PASSWORD`.

### Screenshots

> **Placeholder** — drop the images of the landing page, the ranked matches, the shipment timeline and the admin overview into `docs/` and replace these lines.

| Landing page | Ranked matches for a load | Shipment timeline | Admin overview |
| --- | --- | --- | --- |
| *screenshot placeholder* | *screenshot placeholder* | *screenshot placeholder* | *screenshot placeholder* |

---

## Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser"]
        Public["Public pages<br/>landing page and demo<br/>(no database access)"]
        App["Signed-in app<br/>(farmer / truck owner / admin)"]
    end

    subgraph Next["Next.js 16 · App Router · Vercel"]
        Proxy["proxy.ts<br/>route protection"]
        Pages["Server Components<br/>+ Server Actions"]
        Pure["Pure modules<br/>matching engine · shipment stages<br/>admin summary · demo plan"]
        Hook["/api/paystack/webhook<br/>HMAC-SHA512 signature check"]
    end

    subgraph Supabase["Supabase"]
        Auth["Auth<br/>(@supabase/ssr)"]
        DB[("Postgres<br/>RLS on every table")]
        Fn["Security definer functions<br/>accept_match · advance_shipment<br/>confirm_delivery · resolve_dispute"]
        RT["Realtime<br/>shipment_events"]
    end

    Paystack["Paystack<br/>checkout + signed webhook"]

    Public -.->|pure engine, in the browser| Pure
    App --> Pages
    App --> Proxy
    Proxy --> Auth
    Pages --> Auth
    Pages --> DB
    Pages --> Pure
    Pages -->|service role only| Fn
    Paystack -->|signed event| Hook
    Hook -->|service role only| DB
    Paystack -->|redirect back| Pages
    DB --> RT
    RT -->|live timeline| App
```

The rules that matter:

- The browser talks to Supabase **only** with the anon key, and it may read only what row level security allows it to read.
- The service-role key and the Paystack secret key are read **on the server only** and never reach a client component.
- Every write goes through a **Server Action**; every validation and every ownership check happens on the server.
- The matching engine, the shipment state machine, the admin summary and the demo plan are **pure functions** with no database in them, so they can be unit tested.

## Tech stack

| Part | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, Turbopack, React 19) | Server Components keep the session and the secrets on the server; Server Actions give every write one audited entry point. |
| Language | TypeScript (strict) | The money, the states and the permissions are all typed; `npx tsc --noEmit` runs in CI. |
| Database | Supabase Postgres | Postgres gives row level security, `security definer` functions and row locking — the three things the whole design leans on. |
| Auth | Supabase Auth via `@supabase/ssr` | Session in a cookie, readable by the server components and by `proxy.ts`. |
| Payments | Paystack (test mode) | The reference-based checkout, the signed webhook and the refunds are all we need for a marketplace. |
| Live updates | Supabase Realtime | The shipment timeline follows the events without polling. |
| Map | Leaflet + React Leaflet, with the OpenStreetMap tiles | Free and open, no API key and no account to sign up for; the tiles carry the attribution OpenStreetMap asks for. |
| Styling | One plain CSS file | No UI library: the whole design system is `app/globals.css` with a handful of custom properties. |
| Tests | Vitest | The pure modules are tested without a database and without mocks of the framework. |

## Key engineering decisions

### 1. A pure, tested matching engine with route pass-through and compatibility rules

`lib/matching/engine.ts` has **no database calls**. The caller passes in the load, the candidate trips and the compatibility rules; the engine returns a ranking and an explanation for every rejection.

There is exactly **one source of truth**: `explainTrip(load, trip, compatibility)` returns the five checks in order —

1. the truck carries this load type,
2. there is enough capacity left,
3. the route covers the origin before the destination,
4. the truck leaves before the deadline,
5. the load may travel with the loads already booked

— and the reason a trip is rejected is the detail of the **first check that fails**. `findMatches()` and `explainTrip()` cannot disagree, because the first one calls the second one.

The **route pass-through** is what makes the marketplace work: a truck going `Ibadan → Jos` *via* `Lagos → Kano` can carry a load from Lagos to Kano, because the route of a trip is `origin, ...via_states, destination` and the origin has to come before the destination. That single rule is the difference between "trucks that start where you are" and "trucks that are going your way".

The **compatibility rules** stop the app from putting livestock next to fresh produce: `load_compatibility` says which two load types may share a truck, and the same check runs again when a request is accepted, in the database.

The engine is covered by 29 unit tests, and the demo uses the **same function**, so the public demo cannot drift away from the real app.

### 2. Row level security, with security definer functions where a check needs the database

RLS is the real access control. Every table has it on, and the policies check `auth.uid()` ownership. The signed-in users keep `select` on the tables they may read and **no write privilege at all** on the payment tables — the money is only ever written through the service-role client.

The hard part is the checks that need to look at a *related* row: "is this the owner of the truck behind this trip?", "is this the farmer of the load behind this match?". Those are written as `security definer` functions (`is_trip_owner`, `is_match_trip_owner`, `is_match_participant`, `shipment_viewer_role`) with a fixed `search_path`. The function is allowed to read the row; the user never is. The functions are the only way to change a state:

| Function | Who may call it | What it does |
| --- | --- | --- |
| `accept_match(uuid)` | the owner of the truck | Accepts a request, takes the space off the trip, marks the load as matched. |
| `decline_match(uuid)` | the owner of the truck | Declines a request. |
| `advance_shipment(uuid, text, text)` | the owner of the truck | Records the next stage, in order. |
| `confirm_delivery(uuid)` | the farmer of the load | Records `delivered` **and releases the money** in one transaction. |
| `report_problem(uuid, text)` | the farmer of the load | Records `disputed` and freezes the payment. |
| `resolve_dispute(uuid, text, text)` | an admin | Releases the money to the truck owner or refunds the farmer, and writes the decision to the audit log. |

A column-level grant also keeps the users from promoting themselves: the `profiles` update privilege is taken away and only `full_name`, `phone`, `bio` and `avatar_path` are given back, so an update that touches `role` is refused by Postgres.

> **One warning for whoever touches the migrations:** never run `ALTER TABLE ... FORCE ROW LEVEL SECURITY` on `matches`, `trips`, `loads` or `trucks`. The RLS helpers rely on the table owner bypassing RLS to break the cycle between the policies; forcing RLS makes them recurse for ever.

### 3. Safe concurrent booking with row locking

Two truck owners may accept a request for the same load at the same moment, and a truck may be booked twice for the same trip. `accept_match()` therefore locks the rows it works on:

```sql
select * into v_match from public.matches where id = p_match_id for update;
select * into v_trip  from public.trips   where id = v_match.trip_id for update;
select * into v_load  from public.loads   where id = v_match.load_id for update;
```

and then re-checks, **inside the lock**, that the trip is still open, the load is still open, there is still enough capacity and the load may still travel with what is already booked. The remaining capacity of the trip is only ever written by this function, so two bookings can never overfill a truck.

### 4. Idempotent Paystack payments, with the signature checked and retries handled

The farmer pays on the Paystack checkout. The amount is **always read from the database** (`matches.agreed_price`) and never from the browser, so a farmer cannot pay a different amount than the one that was agreed.

Paystack then posts events to `/api/paystack/webhook`. Every event is:

- **authenticated**: the `x-paystack-signature` header is an HMAC-SHA512 of the raw body, keyed with the secret key, and it is compared in **constant time**. A body that is parsed before it is signed cannot be verified, so the raw body is read as text first.
- **stored**: every event goes into `payment_events` with a unique `event_id` built from the event type, the transaction id and a hash of the body. The unique constraint is what makes the webhook **idempotent**: Paystack may send the same event twice, and it is only ever processed once.
- **acknowledged**: an event that is handled, or that is a duplicate of one that was handled, answers `200`. A **real** processing failure answers `500`, so Paystack sends it again. A signed event about a **reference we do not know** is neither: it is stored in the audit log, **warned about** and answered with `200`, because a payment that does not exist will never become one and retrying it for ever helps nobody.

The farmer is also sent back to `/payments/callback`, which asks Paystack whether the transaction really succeeded — the authority on a payment is Paystack, not the browser.

### 5. The money is held, and released on the delivery confirmation

The payment row has two states: `status` (`pending`, `paid`, `failed`) and `payout_status` (`held`, `released`, `refunded`, `disputed`).

The farmer pays, the money is `paid` but `held`. The truck owner may only move the shipment forward while the payment is paid **and** held. When the farmer confirms the delivery, `confirm_delivery()` writes the `delivered` stage **and** flips the payout to `released` with a timestamp, in a single transaction — there is no way to have one without the other. If the farmer reports a problem instead, the payment becomes `disputed` and the shipment is frozen: both `advance_shipment` and `confirm_delivery` refuse with a clear message until an admin resolves it.

### 6. A strict shipment state machine

`lib/shipments/stages.ts` holds the stage order and the permissions in one pure module, and the database repeats the same rules in the three `security definer` functions.

| Stage | Who records it | What has to be true |
| --- | --- | --- |
| `picked_up` | the truck owner | the match is accepted, the payment is paid and held |
| `in_transit` | the truck owner | the load was picked up |
| `arrived` | the truck owner | the load is in transit |
| `delivered` | the farmer | the load has arrived; the money is released |
| `disputed` | the farmer | between `picked_up` and `delivered`; a note is required |

A stage that is not the next one is refused, so the timeline can never skip a step. One row per stage (a unique constraint on `(match_id, stage)`) keeps it a history and not a log to sort. The events are published to `supabase_realtime`, so the timeline of `/shipments/[matchId]` updates live for both parties.

### 7. An admin area with an audit log

`/admin` shows the users by role, the shipments by stage and the money by payout state, and lists the open disputes. `/admin/shipments` has filters, a search and paging; `/admin/shipments/[matchId]` has both parties, the payment, the timeline and the resolution of a dispute (release or refund, with a note and a confirmation step); `/admin/log` is the audit log.

Only the users in the `admins` table may use it, and **the check runs on the server on every request** — `proxy.ts` asks the database (`is_admin()`) and the admin pages ask again (`requireAdmin()`), so the area does not depend on the browser. The `admins` table is not readable through the API at all: only the SQL editor can write there, and the role of a user is never changed by a migration — `admin` is not a value of `profiles.role`, and neither the sign-up form nor the sign-up metadata can produce one.

Every admin action is appended to `admin_actions` by the same transaction that does the work, so the log cannot fall behind the state of the system.

### 8. Fair cost sharing: the price of a full truck, and the share of it

A truck owner can put one number on a trip: **the price of the whole route with a completely full truck**. Every load on that trip then pays its fair share of it, worked out by a pure module (`lib/pricing/share.ts`):

```text
weight_share    = load_weight_kg / truck_capacity_kg
distance_share  = load_km / route_km
capacity_share  = weight_share × distance_share
quote           = floor(full_truck_price × capacity_share)
```

The quote is **rounded down** to the nearest naira, is never below the minimum charge (₦1,000) and is never above the full-truck price. A load that is half the weight and travels half the route pays a quarter of the price; a load that is a whole truck over the whole route pays the whole price.

The three decisions behind it:

- **The distances are measured along the route, not in a straight line.** `distanceAlongRoute()` walks the points of the trip (origin, the states it passes through, destination) and adds up the legs between the pick-up and the drop-off, so a load that only travels from Lagos to Ibadan on the way to Kano pays for that leg alone.
- **The engine is not touched by it.** `findMatches()` still ranks and rejects exactly as before; a small helper (`attachQuotes()`) attaches a quote and a breakdown to the matches afterwards. A trip without a full-truck price simply has no quote, and the old flow — the farmer offers, the owner agrees — is untouched.
- **The price is worked out again on the server, at the moment of the acceptance.** The truck owner never types it. The server reads the trip, the truck and the load from the database, works the quote out again and passes it to `set_agreed_price()`, which stores it in `matches.price_breakdown` — a snapshot of the numbers the price was worked out from, so a later change never rewrites the history of a shipment. The database refuses any price above the full-truck price of the trip, so the cap does not depend on the browser.

### 9. A marketplace whose boards expose only non-private fields, and one set of acceptance checks

The two marketplace boards are **security definer** functions (`board_trips()` and `board_loads()`) rather than plain table reads, because a board has to show the other party's name and photo while the normal RLS policies keep a `profiles` row private. The functions return only what a public board needs: the route, the times, the capacity, the load types, the full-truck price, whether the row is the caller's own, and the display name, business name, home state and avatar path. They **never return a phone number, a plate number, an email or an owner id**. The phone number is handed out only after the booking is accepted, by `counterparty_contact()`, and only to the two participants.

The two-way booking also has **one set of acceptance checks**. A farmer's request is accepted by `accept_match()` and a driver's offer by `accept_offer()`, but both call the same internal `book_pending_match()`. It locks the match, the trip and the load, re-checks the load type the truck carries, the remaining capacity and the mixing rules, then writes the accepted status and adjusts the capacity. Route and deadline are the owner's decision, not database rules; the marketplace shows them as fit badges and warnings instead. Because the checks are shared, the two entry points into a booking cannot drift apart — and a marketplace request that the fit marks as a mismatch is allowed to be sent, but the impossible acceptance is still refused by the same function.

## Data model

```mermaid
erDiagram
    load_types ||--o{ load_compatibility : "may travel with"
    load_types ||--o{ loads : "type of"
    load_types ||--o{ truck_load_types : "may carry"
    profiles ||--o{ trucks : owns
    profiles ||--o{ loads : posts
    profiles ||--o{ trips : "via"
    trucks ||--o{ truck_load_types : carries
    trucks ||--o{ trips : runs
    loads ||--o{ matches : requested_on
    trips ||--o{ matches : requested_for
    matches ||--o| payments : "paid through"
    matches ||--o{ shipment_events : timeline
    payments ||--o{ payment_events : "audit log"
    admins ||--o{ admin_actions : "did"
```

| Table | What it holds |
| --- | --- |
| `load_types` | The seeded cargo types: fresh produce, livestock, dry grains, chemicals. |
| `load_compatibility` | Which two load types may share one truck. |
| `profiles` | One row per user: name, phone, role. Created by a sign-up trigger. |
| `trucks` | A truck: owner, plate number, capacity in kg. |
| `truck_load_types` | Which load types a truck may carry. |
| `trips` | A journey: origin, via states, destination, departure, remaining capacity, the optional full-truck price, status. |
| `loads` | A farmer's cargo: type, weight, route, deadline, status. |
| `matches` | A load paired with a trip: who started it (`farmer` or `truck_owner`), status, the price offered, the price agreed, the breakdown of how the price was worked out. |
| `payments` | The money of one accepted match: amount in kobo, the Paystack reference, status and payout status. One payment per match. |
| `payment_events` | Everything Paystack sends, kept as an audit log. The unique `event_id` makes the webhook idempotent. |
| `shipment_events` | The timeline of a match: the stage, who did it and when. One row per stage. |
| `admins` | The users who may use the admin area. Only the SQL editor can write here. |
| `admin_actions` | The audit log of the admin area. Append only. |

## Running it locally

### 1. Install

```bash
npm install
```

### 2. Configure the environment

```bash
cp .env.example .env.local
```

Then fill in `.env.local`. The example file lists every variable with a short comment and **no values**:

| Variable | Where it comes from | Who may read it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | public |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API | **server only** |
| `PAYSTACK_SECRET_KEY` | Paystack → Dashboard → Settings → API Keys | **server only** |
| `NEXT_PUBLIC_APP_URL` | the address of the deployment, e.g. `http://localhost:3000` | public |
| `DEMO_PASSWORD` | you choose it; used by `npm run seed:demo` only | **server only** |

### 3. Apply the migrations

Run the eleven files in `supabase/migrations/` **in order** in the Supabase SQL editor (Dashboard → SQL Editor → New query):

| File | What it does |
| --- | --- |
| `001_init.sql` | The tables, the seed data, the sign-up trigger and the RLS policies. |
| `002_fix_rls.sql` | Repairs the ownership helpers and the delete policies. |
| `003_fix_rls_2.sql` | Fixes the insert policies of `trips`, `matches` and `loads`. |
| `004_matching.sql` | `via_states`, the `full` and `declined` states, `get_open_trips()`, `accept_match()`, `decline_match()`. |
| `005_payments.sql` | The `payments` and `payment_events` tables, `is_match_trip_owner()`, `set_agreed_price()` and the RLS of the payment tables. |
| `006_shipments.sql` | The shipment stages, `advance_shipment()`, `confirm_delivery()`, `report_problem()` and the Realtime publication. |
| `007_admin.sql` | The `admins` table, `is_admin()`, `resolve_dispute()`, `admin_overview()` and the audit log. |
| `008_cost_sharing.sql` | `trips.full_truck_price`, `matches.price_breakdown`, the price cap in `set_agreed_price()` and the new columns of `get_open_trips()`. |
| `009_avatars.sql` | `profiles.avatar_path` and `profiles.bio`, the column-level update grant, the public `avatars` bucket with its 2 MB / image-type policies, and the driver fields of `get_open_trips()` and `get_trip_driver()`. |
| `010_profile_and_vehicle_details.sql` | `business_name` and `home_state`, the vehicle details, `update_truck_details()`, `delete_truck()` and the locked fields of a paid shipment. |
| `011_marketplace.sql` | `matches.initiated_by`, `trips.created_at` / `loads.created_at`, `board_trips()`, `board_loads()`, the two detail functions, `offer_trip_for_load()`, `accept_offer()`, `decline_offer()`, the shared `book_pending_match()`, `counterparty_contact()` and the relaxed marketplace insert policy. |

### 4. Run the dev server

```bash
npm run dev
```

The public landing page is at `http://localhost:3000` and the public demo at `http://localhost:3000/demo`. The demo runs the real engine on sample data, in the browser, and saves nothing.

### 5. (Optional) Seed the demo accounts

```bash
DEMO_PASSWORD='choose-a-password' npm run seed:demo
```

The script uses the service-role key of `.env.local` and **refuses to run** if the Supabase URL is not the project of `.env.local`, if the service-role key belongs to another project, or if `DEMO_PASSWORD` is missing. It is idempotent, it never writes to the `admins` table, and it never prints the password.

### 6. (Optional) Try a payment

Paystack runs in **test mode**. With the app running:

```bash
npm run test:webhook -- <payment-reference>
```

sends a signed `charge.success` event to the local webhook, so the payment path can be tested without a public URL. The script refuses to send a signed success event anywhere but `localhost` unless it is given `--force-production`.

## Running the tests

```bash
npm test              # the whole suite
npx tsc --noEmit      # the type check
npm run build         # the production build
```

The suite runs on Vitest and covers the pure modules — the matching engine and its rejections, the shipment stages, the Paystack helpers and the webhook, the payment ledger, the admin summary, and the sample data of the demo:

| Suite | What it covers |
| --- | --- |
| `lib/matching/engine.test.ts` | The ranking, every rejection and the pass-through route. |
| `lib/shipments/stages.test.ts` | The stage order and who may record each stage. |
| `lib/payments/paystack.test.ts` | Kobo conversion, the signature check. |
| `lib/payments/webhook.test.ts` | The answers of the webhook: 200, 401, 500 and the unknown reference. |
| `lib/payments/ledger.test.ts` | The idempotent marking of a payment as paid, and every check that refuses it. |
| `lib/admin/summary.test.ts` | The numbers of the admin overview. |
| `lib/pricing/share.test.ts` | The fair share of the price: the weight, the distance, the minimum charge, the cap and the distances along the route. |
| `lib/pricing/quote.test.ts` | The quote of a load on a trip and the way it is attached to the matches. |
| `lib/demo/sample-data.test.ts`, `lib/demo/plan.test.ts` | The order of the matches and the steps of the demo. |

CI runs the type check, the tests and the build on every push and pull request (`.github/workflows/ci.yml`). The build step uses placeholder values only: the build never talks to Supabase or Paystack.

## Security notes

- **The secrets stay on the server.** `SUPABASE_SERVICE_ROLE_KEY` and `PAYSTACK_SECRET_KEY` are read in `lib/supabase/admin.ts` and `lib/payments/paystack.ts`, and both files import `server-only`, so they cannot end up in a client bundle. They are never prefixed with `NEXT_PUBLIC_`, they are never logged, and the errors that reach the browser never contain a key.
- **The browser never sees a secret.** The only key that reaches the browser is the anon key, and it may read only what the RLS policies allow.
- **Nothing writes the money from the browser.** The signed-in users have no write privilege on `payments` or `payment_events` at all; the money is written only through the service-role client.
- **The webhook is authenticated.** The signature of every event is checked against the raw body in constant time, and the unique `event_id` makes the processing idempotent.
- **The amount comes from the database.** The price the farmer pays is `matches.agreed_price`, never a number from the browser.
- **The admin area is checked on the server**, on every request, in `proxy.ts` and again in the pages.
- **The roles cannot be escalated.** `profiles.role` cannot be updated by the users (column-level grants), `admin` is not a value of `profiles.role`, and the sign-up form and the sign-up metadata cannot produce an admin.
- **The headers are set.** `next.config.ts` sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: strict-origin-when-cross-origin` with every response. They do not affect the Paystack redirect or the Supabase Realtime websocket.
- **The repository holds no secrets.** `.env.local` is ignored by git (`.env*`, with only `.env.example` — which has no values — allowed in), and the whole git history was scanned for keys, tokens and passwords.
- **The seed script is careful.** It refuses to run against anything but the project of `.env.local`, and it never creates an admin.

## Known limitations and next steps

Honest list of what is **not** done yet:

- **Payouts and refunds are ledger entries.** A released or refunded payment is a row in the `payments` table and a line in the admin log — no money is moved to the truck owner. A real transfer needs a verified Paystack business account (or a payout partner), a KYC flow for the truck owners, a commission model and a reconciliation against the bank. Until then, the settlement is a promise the system records, not a transfer it makes.
- **No GPS.** The shipment stages are recorded by the truck owner by hand, and the map shows the truck at the place that matches the stage of the shipment: that is a **stage-based position, not a live GPS position**. There is no location ping from the truck, no ETA and no real "where is my load?" answer, so it is still a phone call. Real GPS (a location table, a ping from the driver's phone and an ETA from it) is the next step.
- **The payout deadline is silent.** If the farmer neither confirms the delivery nor reports a problem within 3 days of the arrival, a scheduled job approves the payout (`014_auto_approve_payouts.sql`). The deadline is shown on the shipment page only: until there are notifications, a farmer who does not open the app does not hear about it.
- **No reconciliation job.** The webhook settles the payments Paystack tells us about. A nightly job that compares the `payments` table with the Paystack transaction list, and that flags the differences, does not exist yet.
- **Paystack runs in test mode only.** The live keys have never been used, the checkout has never been through with real money, and there is no refund from the Paystack side — a refund is only recorded in our ledger.
- **The distances are straight-line estimates between the state capitals.** The share of the price is worked out from the distance between the capitals of the states, measured leg by leg along the route, not from the real road. A route that really goes round a mountain, or a truck that takes the motorway, is not what the quote is based on. Real road distances (a routing service, or a distance matrix kept in the database) are the next step.
- **The database caps the price, it does not work it out.** `set_agreed_price()` refuses a price above the full-truck price of the trip, but the share itself is worked out by the application, in `lib/pricing/`, from the numbers it reads from the database. A second implementation of the same formula in SQL would be another place to keep in step with the first one.
- **No messaging.** The farmer and the truck owner cannot talk to each other inside the app; they use their phone numbers.
- **No receipts.** There is no printable or downloadable receipt for a payment.
- **The matching is one direction only.** The engine ranks the trips for a load, but the truck owner does not get a ranked list of the loads that fit their trip (the demo shows it, the app does not).
- **The load types are four.** Fresh produce, livestock, dry grains and chemicals. A real marketplace needs dozens, and the compatibility table has to be curated per cargo.
- **No notifications.** Nothing is sent by e-mail or SMS: a farmer does not learn that a request was accepted until they open the app.
