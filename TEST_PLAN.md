<!-- The manual test steps of the app, as a short checklist to run by hand. -->

# Test plan

The automated checks are `npm test`, `npx tsc --noEmit` and `npm run build`.
This file is the list of the things a human has to look at, because they
cannot be told by a test: what the pages look like, what the two sides of the
marketplace see, and what happens when the numbers are wrong.

Run it against a local server (`npm run dev`) with the migrations applied.

## Before you start

- [ ] Run `supabase/migrations/008_cost_sharing.sql` in the Supabase SQL editor.
- [ ] Run it a second time: it must finish without an error (it is safe to
      re-run).
- [ ] Run `supabase/migrations/009_avatars.sql` in the Supabase SQL editor.
- [ ] Run it a second time: it must finish without an error (it is safe to
      re-run).
- [ ] `npm run seed:demo` — the demo trip now has a full-truck price of
      150,000 naira.

## The truck owner posts a trip

- [ ] Post a trip with the **Full-truck price** field empty: it is accepted
      and the trip has no price.
- [ ] Post a trip with a full-truck price of, say, 150,000: it is accepted
      and the trip shows the price.
- [ ] Post a trip with a full-truck price of 0 or of letters: it is refused
      with a clear message and no trip is posted.
- [ ] On `/truck-owner`, every trip shows a **fill meter** (the kilogrammes
      booked out of the capacity), the **number of loads** that share it, the
      **earnings so far** and the **earnings at full capacity** (the
      full-truck price).

## The farmer looks at the trucks

- [ ] Post a load and open it: every truck that fits shows the **share of the
      price** your load would come to, with the three lines that explain it
      ("Your load is ... of ... kg", "It travels ... of ... km", "That is ...
      of the truck").
- [ ] The truck that already carries other loads shows a **fill meter** and
      the **number of other loads** that share it. No name of another farmer
      is shown anywhere.
- [ ] The **Cheapest first / Best match first** toggle changes the order of
      the list, and the page keeps the order when it is opened again.
- [ ] On a truck with a price there is **no price field** in the request
      button: the button shows the amount and asks for a confirmation.
- [ ] On a truck without a price the price field is still there and still
      works as before.

## The truck owner accepts the request

- [ ] A request on a trip with a full-truck price shows the **system quote**
      and its breakdown, and the accept button has **no price field**.
- [ ] Accepting it books the load at the quoted price, and the price that was
      agreed is the quote (not a number that was typed).
- [ ] The quote of a request is worked out again on the server when it is
      accepted: change the weight of the load in the database and check that
      the price follows it.
- [ ] A request on a trip **without** a full-truck price still shows the
      price field and still works as before.
- [ ] The farmer pays the agreed price: the amount on the Paystack checkout
      is the quote.

## The breakdown is shown and kept

- [ ] The shipment page shows the breakdown of the price under the price.
- [ ] The admin shipment page shows the same breakdown.
- [ ] The breakdown is a snapshot: change the full-truck price of the trip
      afterwards and the breakdown on the shipment does not change.

## The cap

- [ ] The database refuses a price above the full-truck price: call
      `set_agreed_price` with a price higher than the full-truck price of the
      trip and it raises the error "The agreed price cannot be more than the
      full-truck price".

## The demo

- [ ] `/demo` → farmer side: the results show the quote of every truck that
      fits, with the breakdown, and the loads that already share the best
      truck with the share they pay.
- [ ] `/demo` → truck owner side: the trip shows its full-truck price and its
      fill meter, the load that fits shows what the farmer pays, and the load
      that is already on the trip is listed.
- [ ] The demo still saves nothing: no trip, no load and no request is
      created in the database while it runs.

## Redirects and sessions

The pure redirect rules are covered by `lib/auth/redirects.test.ts`. These
cases need a browser and a real session:

- [ ] Logged out, open `/dashboard`: one redirect to `/login`, which renders.
- [ ] Logged in with a profile, open `/dashboard`: one redirect to `/farmer`
      or `/truck-owner`, which renders.
- [ ] Logged in with no profile row, open `/dashboard`: the "Your profile is
      missing" message renders (no redirect, no loop).
- [ ] Logged in as an admin, open `/dashboard`: one redirect to `/admin`,
      which renders.
- [ ] With a stale or expired session cookie the server cannot refresh, open
      `/dashboard`: one redirect to `/login`, which renders, and the stale
      auth cookie is gone from the browser (it is not sent on the next
      request).

## The old behaviour still works

- [ ] A trip without a full-truck price, a farmer who offers a price, a
      truck owner who agrees another one, a payment that is held and released
      on the delivery: all of it works exactly as before.
- [ ] The webhook, the shipment stages and the admin area are untouched.

## The shared navigation bar

The link rules are covered by `lib/nav/links.test.ts`. These cases need a
browser:

- [ ] Logged out, open `/`: the bar shows the brand on the left and
      **Home**, **Try the demo**, **Log in**, **Sign up** on the right. The
      brand goes to `/`.
- [ ] Log in as a farmer: the bar shows **Dashboard**, **Try the demo**,
      **Log out**; the brand goes to `/dashboard` and lands on `/farmer`; the
      old header logout button and admin link are gone; "Welcome, <name>" is
      still on the page.
- [ ] Log in as a truck owner: the same with `/truck-owner`.
- [ ] Log in as an admin: the bar shows **Admin**, **Shipments**,
      **Disputes**, **Log**, **Try the demo**, **Log out**; the old admin
      sub-navigation is gone and there is only one navigation.
- [ ] Open `/login`, `/signup`, `/demo`, a shipment page and every admin page:
      the same bar is there, with no duplicated logout button.
- [ ] The link of the page you are on has `aria-current="page"` (use the
      browser inspector or a screen reader) and is highlighted.
- [ ] **Desktop, wider than 768px**: the links are in one row, brand left,
      links right.
- [ ] **Mobile, 768px and narrower**: the links collapse behind a hamburger
      button with a real `<button>`, `aria-label`, `aria-expanded` and
      `aria-controls`. It opens a dropdown panel under the bar.
- [ ] The panel closes when a link is clicked, when the route changes, when
      Escape is pressed and when the page is clicked outside the panel.
- [ ] When it opens, focus moves into the panel; Escape puts the focus back on
      the menu button; every link, the brand and the button show a visible
      focus outline.
- [ ] **Skip to content** is the first thing Tab reaches; activating it moves
      the focus to the page content.
- [ ] On a shipment page with the map, open the mobile menu: the panel is
      above the Leaflet map and its controls, and it is never hidden behind
      them. Scroll the page: the bar stays at the top.
- [ ] **Log out** in the bar signs out and lands on `/login`.

## The pages are readable

- [ ] Turn the operating system and the browser to dark mode, then open `/`,
      `/demo`, `/login`, `/signup`, `/farmer`, `/truck-owner`,
      `/shipments/[matchId]` and the admin pages.
- [ ] Every page keeps a light background with dark text: the cards, the
      forms, the tables, the badges and the alerts are all readable.
- [ ] Inputs, selects and textareas keep a light background with dark text
      (the native browser widgets do not turn black).
- [ ] No page is black with only the Log out button visible.

## The home link and the landing page

- [ ] Logged out, open `/`: the bar shows **Home** first, then Try the demo,
      Log in and Sign up. The brand goes to `/`. The landing page shows
      **Try the demo**, **Sign up** and **Log in**.
- [ ] Log in as a farmer and open `/` directly: it is not redirected. The
      landing page shows **Go to my dashboard** and **Try the demo**, and the
      dashboard button lands on `/farmer`.
- [ ] Do the same as a truck owner: the button lands on `/truck-owner`.
- [ ] Do the same as an admin: the button lands on `/admin`.
- [ ] Logged in, open `/login` and `/signup`: both still send you to
      `/dashboard`, which still sends you on by role.
- [ ] Logged in, open `/dashboard`: it still sends you to the dashboard of
      your role.
- [ ] As a farmer or an admin, the first nav link is still **Home** and the
      brand still goes to `/`.

## The farmer dashboard

- [ ] Open `/farmer`: the page has the shared title row, the Overview / My
      loads / Requests / Shipments sidebar, and the Overview link is
      highlighted. The welcome shows your name and a **Post a load** button.
- [ ] The stat cards show open loads, pending requests, shipments in
      progress, delivered and money held in escrow in naira. With no data they
      all show zero and the escrow amount is `₦0.00`.
- [ ] With an accepted request that is not paid, it appears under **Action
      needed** with the **Pay now** button, and that button still opens
      Paystack.
- [ ] With a paid shipment that has arrived, it appears under **Action
      needed** with a **Confirm delivery** link that opens the shipment page.
- [ ] The **Recent activity** list shows the latest shipment stages and the
      request sent/accepted/declined lines with their times, newest first.
      With no activity it shows a helpful message and a **Post a load**
      button.
- [ ] Open `/farmer/loads`: the All / Open / Matched / Cancelled tabs filter
      the list through the URL (`?status=open` and so on), stay highlighted,
      and an open load still has **Find trucks** and a **Cancel** button. The
      **Post a load** button opens `/farmer/loads/new` with the existing form,
      and posting a load still works.
- [ ] Open `/farmer/loads/[id]` from Find trucks: the ranked trucks, the
      requests and the matching still work exactly as before.
- [ ] Open `/farmer/requests`: every request has its pending, accepted or
      declined badge, the quote or agreed price, and **Pay now** where the
      request is accepted and not paid.
- [ ] Open `/farmer/shipments`: only paid shipments are listed, each with the
      current stage badge, the payout state (held, released or disputed) and a
      **Track shipment** link that still opens the shipment page.
- [ ] **Desktop, wider than 768px**: the sidebar is on the left and the
      content on the right.
- [ ] **Mobile, 768px and narrower**: the sidebar becomes a horizontally
      scrollable tab bar above the content, and every section is still
      reachable and highlighted.

## The truck owner dashboard

- [ ] Open `/truck-owner`: the page has the shared title row, the Overview /
      My trucks / Trips / Requests / Shipments sidebar, and only Overview is
      highlighted. The welcome shows your name and a **Post a trip** button.
- [ ] The stat cards show trucks, open trips, pending requests, shipments in
      progress, delivered, money secured and money released in naira. With no
      data they all show zero and the money amounts are `₦0.00`.
- [ ] A pending request appears under **Action needed** with **Accept** and
      **Decline**; both still work. On a trip with a full-truck price the
      system quote is shown and there is no price field.
- [ ] A paid shipment that still needs its next stage appears under **Action
      needed** with an **Update shipment** link that opens the shipment page.
      A shipment that has arrived is not listed as an owner action.
- [ ] The **Recent activity** list shows the latest shipment stages and the
      new/accepted/declined request lines with their times, newest first. With
      no activity it shows a helpful message and a **Post a trip** button.
- [ ] The driver profile section still saves the photo, name, phone and bio.

## The truck owner sections

- [ ] Open `/truck-owner/trucks`: every truck shows its plate, capacity and
      load types. **Delete** still works.
- [ ] **Add a truck** opens `/truck-owner/trucks/new` with the existing form,
      and adding a truck still works.
- [ ] Open `/truck-owner/trips`: every trip shows its route, departure, fill
      meter, the number of loads sharing it, the earnings so far and the
      potential earnings. A trip without a full-truck price says the potential
      earnings are not set.
- [ ] The All / Open / Full / Cancelled tabs filter the trips through the URL
      (`?status=open` and so on) and stay highlighted. **Cancel** still works.
- [ ] **Post a trip** opens `/truck-owner/trips/new` with the existing form;
      the via states and the full-truck price still post correctly.
- [ ] Open `/truck-owner/requests`: every request has its pending, accepted or
      declined badge. A priced trip shows the system quote with its breakdown;
      a trip without a price still shows the offered price or the price field.
      **Accept** and **Decline** appear on pending requests only.
- [ ] Open `/truck-owner/shipments`: only paid shipments are listed, each with
      its current stage badge, its payout state (held, released or disputed)
      and an **Update stage** link that opens the shipment page. Marking a
      stage there still works.
- [ ] **Desktop, wider than 768px**: the sidebar is on the left and the
      content on the right.
- [ ] **Mobile, 768px and narrower**: the sidebar becomes a horizontally
      scrollable tab bar above the content, and every section is still
      reachable and highlighted.

## The truck owner cannot see other owners' data

- [ ] Log in as a second truck owner: the overview, trucks, trips, requests
      and shipments show only that owner's rows. Another owner's trip, request
      and payment are not visible.

## The profile photo (farmer and truck owner)

Run `supabase/migrations/009_avatars.sql` first, twice (the second run must
not fail). In the Supabase dashboard, check Storage → `avatars`: the bucket is
public, has a 2 MB limit and allows only `image/jpeg`, `image/png` and
`image/webp`.

- [ ] Log in as a farmer and open `/farmer`. The **My profile** section shows
      your name, phone, role (**Farmer**) and the initials in a circle (there
      is no photo yet). The navigation bar shows the same initials.
- [ ] Pick a JPEG, PNG or WebP under 2 MB: the preview shows your photo
      immediately, before saving.
- [ ] Pick a GIF or an SVG: it is refused with "Choose a JPEG, PNG or WebP
      image." and no preview is shown.
- [ ] Pick an image over 2 MB: it is refused with "The photo must be 2 MB or
      smaller."
- [ ] Save the profile: a success message appears, the card and the navigation
      bar switch to the photo, and the page reloads the server data.
- [ ] Refresh the browser: the photo is still there (it is saved in
      `profiles.avatar_path`, not only in the browser).
- [ ] Log out and log in again: the photo is still there.
- [ ] Open `/farmer` in another browser or on another device: the same photo
      is there (it is served from the public `avatars` bucket).
- [ ] In Supabase Storage, the file is at `<your user id>/avatar-<timestamp>.<ext>`.
- [ ] Upload a second photo: the new one shows and the old file is gone from
      the bucket.
- [ ] Log in as a truck owner and open `/truck-owner`. The **My driver profile**
      card shows the name, phone, role (**Truck owner**) and the plate number
      of the first truck, and the same form works the same way.
- [ ] Open a farmer's load page (`/farmer/loads/[id]`) and a shipment page as
      the other side: the driver card shows the uploaded photo, and the
      initials when there is no photo.
- [ ] As a second user, try to upload to the first user's folder with the
      Supabase API: the storage policy refuses it.
- [ ] The profile save still refuses a role change: a request that touches
      `profiles.role` is refused by Postgres (the column grant still leaves
      `role` out).

## The avatar bucket setup (one constant, script and clear error)

- [ ] In `lib/avatar/constants.ts`, `AVATAR_BUCKET` is `'avatars'`; the
      migration and the upload code use that same name.
- [ ] Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` (Dashboard → Project
      Settings → API → service_role). Do not paste it anywhere else.
- [ ] Run `npm run setup:avatars`: it prints that the bucket exists, shows
      public = true, the 2 MB limit and the three image types, and does not
      print the key.
- [ ] Run `npm run setup:avatars` a second time: it updates the same bucket
      and finishes without an error (it is idempotent).
- [ ] Temporarily blank `NEXT_PUBLIC_SUPABASE_URL` and run
      `npm run setup:avatars`: it refuses to run with a clear message. Put the
      URL back afterwards.
- [ ] In Supabase Storage → `avatars` → Policies, the read policy is public
      and the insert, update and delete policies only allow the signed-in
      user's own `<user id>/...` folder.
- [ ] Upload a photo before the bucket exists (or against a project without
      the migration): the form shows "Photo storage is not set up yet." and the
      server log has the real storage error. After the bucket and policies are
      there, the same upload succeeds.
- [ ] Force another storage failure (for example, make the bucket refuse the
      file type in the dashboard): the form shows the real error text.

## The display name (welcome, navigation and name editing)

No new migration is needed for this change. The signup trigger in
`001_init.sql` already reads the same `full_name` metadata key that the signup
form sends.

- [ ] Open `/farmer` as the demo farmer: the welcome reads
      "Welcome, Amaka Demo Farmer", and the navigation bar shows the same name
      and initials.
- [ ] In Supabase, set a test user's `profiles.full_name` to `NULL` (and again
      to an empty string): open `/farmer` or `/truck-owner` and the welcome
      reads "Welcome, <part of the email before @>", not "Welcome, Farmer" or
      "Welcome, Truck owner".
- [ ] Set `profiles.full_name` to `Farmer` for a farmer (and `Truck owner` for
      a truck owner): the welcome still uses the email prefix.
- [ ] Set it back to a real name: the welcome shows the real name again.
- [ ] Sign up as a new farmer with a full name, then open `/farmer`: the
      greeting uses that name, and `profiles.full_name` holds it (the signup
      metadata key `full_name` matches the trigger).
- [ ] Open `/farmer` with a no-name account: under **My profile**, the small
      **Edit your name and phone** form appears above the photo form.
- [ ] Enter a name of 1 character: it is refused with "Enter a name between 2
      and 60 characters."; a 61-character name is refused the same way.
- [ ] Enter a phone with a letter or parentheses: it is refused with "Use only
      digits, spaces, + and - in the phone number."
- [ ] Save a valid name and phone: the success message appears, and the card,
      the welcome and the navigation bar show the new name without a manual
      reload.
- [ ] Refresh, log out and log back in: the new name and phone are still there.
- [ ] Check that `profiles.role` is unchanged (still `farmer` or
      `truck_owner`) and the bio and `avatar_path` are unchanged.
- [ ] Do the same as a truck owner on `/truck-owner`.
- [ ] The photo and bio form below still works on its own: change the bio and
      upload a photo, then check that the name and phone stayed as they were.

## The Edit profile modal (010)

Run `supabase/migrations/010_profile_and_vehicle_details.sql` in the Supabase
SQL editor, then run it a second time: both runs must finish without an error.

### Database

- [ ] `profiles` has `business_name`, `home_state` and `bio`; `home_state`
      rejects a value that is not one of the Nigerian states and `bio` rejects
      more than 200 characters.
- [ ] `trucks` has `vehicle_type`, `make_model` and `year`; `vehicle_type`
      rejects an unknown type and `year` rejects 1979 and 2101.
- [ ] A direct update of `profiles.role` is still refused by Postgres, while
      `full_name`, `phone`, `avatar_path`, `business_name`, `home_state` and
      `bio` can be saved.
- [ ] `update_truck_details` and `delete_truck` are callable by an authenticated
      user and not by `anon`.

### The modal itself

- [ ] Open `/farmer`: the profile card has one **Edit** button. The old name
      and phone form and the old photo and bio form are gone.
- [ ] Click **Edit**: a centered dialog opens with a dark backdrop and the
      **Profile** tab. The background page does not scroll.
- [ ] Press Escape, click the close button and click the dark backdrop: each
      closes the dialog and the focus goes back to the **Edit** button.
- [ ] Change a field, then try to close: the browser asks before throwing the
      changes away. Cancel keeps the dialog open; confirm closes it.
- [ ] On a screen 640px wide or narrower the dialog is a full-width sheet that
      fills the screen.

### Profile tab (farmer and truck owner)

- [ ] The preview under **What others will see** updates as the name, phone,
      bio and photo change.
- [ ] A name of 1 or 61 characters, a phone with letters or 6 or 16 digits, a
      bio over 200 characters and a business name over 80 characters each show
      a field-level error and are not saved.
- [ ] Choose a home state from the dropdown: it is saved. Save a valid profile:
      the success message appears and the card, the welcome and the navigation
      bar show the new values after the refresh.
- [ ] The bio counter counts up to 200 as you type.
- [ ] The truck owner sees the label **Company or business name**; the farmer
      sees **Farm name**.
- [ ] Pick a JPEG, PNG or WebP under 2 MB: the preview changes before saving.
      Save it: the card and the navigation bar show the photo, and the file is
      at `avatars/<your user id>/avatar-<timestamp>.<ext>`.
- [ ] Click **Remove photo** then save: the photo disappears from the card and
      the navigation bar and the file is gone from the bucket.
- [ ] The helper text matches what really happens: a truck owner's details show
      on a farmer's load page, a farmer's card does not show to a truck owner,
      and `business_name` / `home_state` are not shown to other people.

### Vehicles tab (truck owner only)

- [ ] Open `/truck-owner` and click **Edit**: the **Vehicles** tab is there. It
      is not there for a farmer.
- [ ] The owner's trucks show as selectable cards; clicking one loads its plate,
      type, make and model, year, capacity and load types.
- [ ] Save a new plate, type, make/model, year and capacity with at least one
      load type: the success message appears and the fleet list shows the new
      values after the refresh.
- [ ] **Add a vehicle** with a valid plate (5 to 12 letters, digits, spaces or
      dashes) and capacity up to 60,000 kg: it appears in the fleet.
- [ ] A plate that is too short/long or has `/`, a capacity of 0 or over 60,000
      and a year outside 1980 to 2100 each show a field-level error and nothing
      is saved.
- [ ] **Delete this vehicle** asks for confirmation first. Cancel leaves the
      truck; confirm deletes it.
- [ ] Delete is disabled with a clear reason when the truck has an open trip or
      a shipment in progress.

### The shipment and booking rules

- [ ] Make a paid shipment on this truck reach **picked up**, **in transit** or
      **arrived**. In the Vehicles tab the plate, capacity and load types are
      disabled and the reason says the truck has a shipment in progress.
- [ ] On a truck with a load already booked on an upcoming trip, try to remove
      that load type: it is disabled with the reason, and the database refuses
      the same change if it is called directly.
- [ ] Try to reduce the capacity below the kilogrammes already booked on an
      upcoming trip: the field shows the minimum and the database refuses it.
- [ ] Increase the capacity of a truck with an open trip: after saving, the
      open trip's remaining capacity has grown by the same difference.
- [ ] Delete a truck with no open trip and no shipment in progress: it is
      deleted. Try again with an open trip, then with a shipment in progress:
      each is refused with the reason.
- [ ] The rest of the app is unchanged: posting a trip, accepting a request,
      paying, the shipment stages, the admin area and the demo still work.

## Marketplace and two-way booking (011_marketplace.sql)

Apply `supabase/migrations/011_marketplace.sql` first, then reload the app.

### Navigation and boards

- [ ] Sign in as a farmer: the nav shows **Marketplace**. Sign in as a truck
      owner: it shows there too. A logged-out visitor and an admin do not see
      it.
- [ ] Open `/marketplace` as a farmer: it lands on `/marketplace/trucks`. As a
      truck owner it lands on `/marketplace/loads`.
- [ ] The two tabs **Available trucks** and **Loads waiting** switch between
      the boards and mark the current one.
- [ ] Filter by from state, to state, load type and a date range; change the
      sort; tick **Only mine**; the URL carries the values and the cards,
      12 a page, follow. A bad value in a hand-edited URL falls back instead of
      crashing.

### Fit and selection

- [ ] As a farmer with at least one open load, pick it in **For which of my
      loads?**: the URL gets `for_load=...` and every truck card shows the
      verdict, the five badges and, where the truck has a full-truck price and
      covers the route, "Your share is about ...".
- [ ] As a truck owner with an open trip, pick it in **For which of my trips?**:
      the URL gets `for_trip=...` and every load card shows the fit.
- [ ] A truck with the wrong load type or too little space shows **Mismatch**
      and the stronger warning, but the detail page still offers the request /
      offer.
- [ ] A truck whose route does not cover the load shows **Partial fit** and the
      "the driver may decline" warning; the action is still allowed.
- [ ] A trip without a full-truck price shows no system quote and asks for a
      typed price.

### Requesting and offering

- [ ] Farmer on a truck detail: choose a load, see the route map and the full
      check list, then **Request this truck**. The request appears on the
      farmer's Requests page and on the owner's Requests page.
- [ ] Owner on a load detail: choose one of their trips, see the route map and
      the full check list, then **Offer this trip**. The offer appears on the
      owner's Requests page and on the farmer's Requests page under **Offers
      from drivers**.
- [ ] A price above the full-truck price is refused; a price of zero or below
      is refused. The typed price is never trusted: edit it in the browser and
      the server still checks it.
- [ ] If a live request or offer already exists for the same load and trip, the
      detail page shows its status instead of the action button.
- [ ] A farmer cannot request another farmer's load; a truck owner cannot offer
      another owner's trip; those cards are read-only.

### Accept, decline and cancel

- [ ] Farmer accepts a driver's offer: the load is booked, the agreed price is
      the offered price, and the existing **Pay now** flow works unchanged.
- [ ] Farmer declines a driver's offer: it becomes `declined` on both sides.
- [ ] Farmer cancels their own pending request, and owner cancels their own
      pending offer: the row disappears from the other side too. A decline or
      cancel is not offered for an accepted match.
- [ ] The farmer overview **Action needed** lists a pending offer with Accept
      and Decline; the owner overview does not list the owner's own sent offer
      as a new request.
- [ ] Owner Requests shows the offers they sent with their status and a
      **Cancel offer** button; farmer Requests shows the offers from drivers
      with the fit, the price, Accept and Decline.

### Contact, security and regressions

- [ ] Before acceptance, no board or detail page shows a phone number, a plate
      number or an email.
- [ ] After acceptance, the shipment page shows the other party's name and
      phone (the farmer sees the driver card; the truck owner sees **The
      farmer**), and both Requests pages show the contact on the accepted row.
- [ ] The acceptance still refuses a load type the truck does not carry, not
      enough remaining capacity, and an impossible mix, whichever side started
      the match.
- [ ] The rest of the app is unchanged: sign-up, posting a load and a trip,
      Find trucks, Accept/Decline, Paystack, the shipment stages, the admin
      area and the demo still work.

## Contact privacy and farmer request quotes (012_privacy_contacts.sql)

Apply `supabase/migrations/012_privacy_contacts.sql` first, then reload the app.

- [ ] Run `supabase/migrations/012_privacy_contacts.sql` in the Supabase SQL
      editor. Run it a second time: it must finish without an error (it is
      safe to re-run).
- [ ] As a farmer in a real session, open the browser console on any app page
      and call `get_open_trips` through the REST API:
      `fetch('<NEXT_PUBLIC_SUPABASE_URL>/rest/v1/rpc/get_open_trips', { method: 'POST', headers: { apikey: '<NEXT_PUBLIC_SUPABASE_ANON_KEY>', Authorization: 'Bearer ' + JSON.parse(localStorage.getItem('sb-<project-ref>-auth-token')).access_token, 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.json())`.
      No row may contain `driver_phone` or `truck_plate`.
- [ ] Before any booking is accepted, no driver or farmer phone number is
      visible anywhere in a real session: the driver card on
      `/farmer/loads/[id]` and `/farmer/requests` has no **Call** button, the
      truck cards show no plate number, and an owner sees no farmer phone on a
      pending request.
- [ ] An open truck still returns the driver's name, business name, home
      state, photo and bio (the driver card shows the name, photo and bio),
      only without the phone and the plate.
- [ ] After a booking is accepted, the farmer's shipment page shows the
      driver's phone and plate, and the truck owner's shipment page shows the
      farmer's name and phone. Both Requests pages show the contact on the
      accepted row.
- [ ] An admin still sees both names and phones (and the plate) on
      `/admin/shipments/[matchId]`.
- [ ] On `/farmer/requests`, a request on a trip that has a full-truck price
      shows the **System quote** amount and its breakdown lines ("Your load is
      ... of ... kg", "It travels ... of ... km", "That is ..."). A trip
      without a full-truck price still shows the typed or offered price and no
      system quote.
- [ ] The same system quote appears on **Offers from drivers** while the offer
      is pending, and on **Requests you sent** while the request is pending.
- [ ] The rest of the app is unchanged: Find trucks, Accept/Decline, Pay now,
      the shipment stages, the marketplace and the demo still work.

## Marketplace duplicates and a new owner's trip (013_marketplace_duplicates.sql)

Apply `supabase/migrations/013_marketplace_duplicates.sql` first, then reload
the app. Run the migration a second time: it must finish without an error.

### Before the code fix (evidence)

- [ ] Read the notices of the migration. If it says the unique index was
      **skipped**, copy the duplicate groups it lists before going further;
      those groups have more than one trip or load with matches and must be
      decided by hand.
- [ ] Run `npx tsx scripts/diagnose-trips.ts <owner email>` (the service-role
      key must be in `.env.local`; it is never printed). It lists the duplicate
      open trips and each trip of that owner with the board's conditions.

### After the code fix

- [ ] **Double-click prevention:** post a brand-new trip and double-click
      **Post trip** as fast as you can. You land on `/truck-owner/trips` and
      exactly one trip exists with that truck, route and departure.
- [ ] **Same trip again:** post the same trip again (same truck, route, via
      states and departure, or a departure within 60 minutes). You see
      "You already posted this trip" and no second row is created.
- [ ] **Same exact row in the database:** if a second trip is forced through
      the API, the database refuses it with error code 23505 and the app shows
      the same friendly message, not a raw database error.
- [ ] **New account, another account:** create a brand-new truck owner
      account, add a truck with load types, and post a trip leaving in the
      future. Sign in as another account (a farmer or a different owner) and
      open `/marketplace/trucks` straight away: the new trip is there without
      a hard refresh. As the owner, the same card shows the **Yours** tag.
- [ ] **Tab, filters and pages:** as a truck owner, `/marketplace` opens the
      **Loads waiting** tab by default, so click **Available trucks**. Clear
      the from/to state, load type and date filters, untick **Only mine**,
      then check both sorts and page 2. A trip that is not on page 1 is still
      reachable; the default filter is empty and the page size is 12.
- [ ] **Refresh:** after the redirect to the Trips list, press refresh. It is
      a plain GET: no second trip is posted.
- [ ] **Load and truck forms:** double-click **Post load** and **Add truck**:
      one row each, the button says "Saving..." while the request is pending,
      and the page leaves the form after success.
- [ ] **Duplicate load and plate:** post the same open load again and add a
      truck with the same plate in a different case or with spaces. Both are
      refused with a friendly message, and no duplicate is written.
- [ ] **Dates:** post a trip for 10:00 in Lagos from a server running in UTC.
      The departure is stored as 09:00 UTC and the Marketplace shows 10:00 in
      Lagos, not 11:00.
- [ ] **Existing groups with matches:** if the migration reported that the
      trips or loads index was skipped, resolve the listed groups by hand
      (cancel or merge the one you do not want), run the migration again, and
      confirm it now creates the index and prints its notice.

## Whole-number price, weight, capacity and year fields

These steps use the shared props in `lib/forms/number-props.ts`. The browser
must never show "Please enter a valid value" for a normal whole naira amount.

### Every price field

Type each of `1000`, `25000`, `150000` and `999999` into every price field
below and confirm the browser shows no error and the form submits:

- [ ] Farmer: the offered price on `/farmer/loads/[id]`.
- [ ] Farmer: **Your price** on `/marketplace/trucks/[tripId]`.
- [ ] Truck owner: **Agree price** on `/truck-owner/requests` (a request with
      no system quote).
- [ ] Truck owner: **Your price** on `/marketplace/loads/[loadId]`.
- [ ] Truck owner: **Full-truck price** on `/truck-owner/trips/new`.
- [ ] Try `1`, `1000000000` and `1000000001` in a price field: the first two
      are accepted, the last is refused with a clear range message and no
      browser step error.

### Pasted and invalid values

- [ ] Paste `25,000` and `25 000` into a price field: both are read as 25000
      and no crash or raw browser error appears.
- [ ] Paste `abc` and `1.5` into a price field: a clear server message appears
      instead of a crash.
- [ ] On a trip with a full-truck price, offer or request more than that
      price: the existing full-truck cap refuses it with the clear message and
      the cap still works.

### Weight, capacity and year

- [ ] Post a load with a weight of `1`, `1200` and `999999`: all are accepted
      as whole kg.
- [ ] Add or edit a truck with a capacity of `1`, `5000` and `60000`: all are
      accepted; `60001` is refused with a clear message.
- [ ] Add or edit a truck with a year of `1980`, `2018` and `2100`: all are
      accepted; `1979` and `2101` are refused with a clear message.
- [ ] The demo weight field accepts `1200` and shows no browser error.
- [ ] The price, weight, capacity and year inputs open the number keyboard on
      a phone (`inputMode="numeric"`).


## Responsiveness (whole app)

Run the automatic check first: `npm run build`, `npm start`, then
`npm run check:overflow` (Playwright with Edge or Chrome; set `PW_CHANNEL` if
needed). It opens `/`, `/demo`, `/login` and `/signup` at 320, 375, 768, 1024
and 1440px, injects a 300-character message, a UUID and a long email into the
message component, a card and a badge, and fails if the page scrolls sideways.

Manual checklist, repeated at **320px, 375px, 768px and 1280px**:

- [ ] As a **farmer**, open Overview, My loads, the load detail (Find trucks),
      Requests and Shipments.
- [ ] As a **truck owner**, open Overview, My trucks, Trips, Requests and
      Shipments.
- [ ] As an **admin**, open Overview, Shipments, one shipment detail, Disputes
      and Log.
- [ ] Open the public landing page, the demo, login and signup.
- [ ] Trigger a long error message (for example accept a request that cannot
      be booked, or paste a long invalid value into a form). The full message
      wraps inside its card and the page still does not scroll sideways.
- [ ] Long unbroken text (a plate number, a UUID, an email, a reference code,
      a description or a URL) wraps instead of pushing the page wider.
- [ ] The admin tables scroll inside their own container, never the page.
- [ ] The Leaflet maps fit the screen and keep a usable height.
- [ ] The nav and its mobile menu, the dashboard sidebar/tab bar and the Edit
      profile modal never run off the screen; buttons and inputs are easy to
      tap (at least 44px) on a phone.

## Landing page (isolated landing-v2 rebuild)

- [ ] The hero fit ticket plays exactly once (about three seconds): the five
      checks tick off in order and the Matched stamp appears, and it does not
      loop. With the operating system set to reduced motion it shows the final
      state immediately.
- [ ] The tracking island is not mounted before it is approached: no stage
      buttons in the DOM and no `tracking-route` chunk requested until the
      section is scrolled near; after scrolling the buttons work and the
      tomato marker moves between Picked up, In transit, Arrived and Delivered.
- [ ] Lazy sections appear ready without a visible entrance effect and without
      a layout jump; the tracking placeholder has the same height as the loaded
      island.
- [ ] Every landing button works: Try the demo, Create an account, Log in, and
      Go to my dashboard for a signed-in visitor (by role). The dashboard
      button is checked once with a farmer, once with a truck owner and once
      with an admin.
- [ ] The page is readable and does not scroll sideways at 320, 375, 768,
      1024 and 1440px; `npm run check:overflow` passes.
- [ ] Keyboard: Tab reaches the skip link, nav links, hero buttons, audience
      buttons, the tracking stage buttons and the closing buttons, with a
      visible focus ring; no focus trap.
- [ ] One `h1`; there is a main landmark and a contentinfo footer; decorative
      route lines, markers and the Matched stamp are hidden from assistive
      technology where they are not meaningful.
- [ ] The navigation on `/` is quiet and transparent with no pill, and every
      other page keeps the shared navigation exactly as before.
- [ ] Other pages are unchanged: login, signup, demo, both dashboards,
      marketplace, a shipment page and the admin pages.

## Landing page (v3 static build under `public/landing/`)

- [ ] Logged-in user (farmer, truck owner, or admin) opens `/` and sees
      **Go to my dashboard** pointing to their role's dashboard instead of
      **Log in** and **Sign up**, both in the desktop nav and mobile menu.
- [ ] Every header link works: **Why we built this** (opens dialog), **The fit
      check** (scrolls to the match room), **Log in** (`/login`), **Sign up**
      (`/signup`), and **Try the demo** (`/demo`).
- [ ] Hero photo framing looks right at both ends of the scroll (`progress = 0`
      and `progress = 1`), and the hero headline blurs/lifts cleanly in between.
- [ ] With reduced motion enabled (`prefers-reduced-motion: reduce`), the intro
      skips immediately, zoom stays at `1`, and no blur is applied.
- [ ] No horizontal overflow at `320`, `393`, `768`, `900`, `1440`, and `1920`
      widths (`npm run check:overflow` passes).
- [ ] Keyboard use: Tab reaches skip link, nav links, tabs (Left/Right/Home/End),
      the Pause/Resume button, CSV download, dialogs (Escape & outside click),
      and mobile menu (focuses first item on open, returns focus on Escape).
- [ ] Other pages (`/demo`, `/login`, `/signup`, dashboards, marketplace,
      shipments, admin) remain unchanged.

## Match Room demo (Playwright, headless Chromium)

Run against the static landing page (`/landing/index.html`, or `/` with the
Next.js rewrite). Scroll to the Match Room so the product section becomes
visible, then run these checks.

- [ ] **Removed visuals:** no `.sonar-sweep`, sonar SVG, `#waveform`,
      `#play-sample` or fit-check run button in the DOM; the Match Room is
      labelled **DEMO · SAMPLE DATA** and the footer says it is not a real
      shipment.
- [ ] **Timeline:** one step at a time with the plain captions **Post your
      load**, **Drivers send offers**, **Accept one**, **Booked** over a loop
      no longer than 15 seconds (about 14.6s); the loop restarts at step 1.
- [ ] **Offers:** three offers arrive one at a time during "Drivers send
      offers"; each row shows only a driver name, route, price and one short fit
      line. No offer is marked "best". In "Accept one" the chosen offer gets
      the selected border and the **Accept offer** button is pressed.
- [ ] **Tabs:** Tomatoes (Kano → Lagos, 1,200 kg, Fresh Produce, Adebayo
      Ogunlesi, ₦18,000.00), Cattle (Kaduna → Lagos, 3,000 kg, Livestock,
      Ibrahim Sani, ₦45,000.00) and Maize (Kano → Ibadan, 1,500 kg, Dry Grains,
      Nnamdi Okafor, ₦27,500.00). Changing tab resets the story to step 1; it
      also works with Left/Right/Home/End and ArrowRight changes to Cattle.
- [ ] **Booked:** final frame shows the `accepted` badge, the `Matched` load
      status, the chosen driver and route, and the exact line **Offer accepted.
      The load is now booked and ready to pay.**
- [ ] **Pause:** pressing **Pause** freezes the current step, offers and timer
      (no progress after 2s), sets `aria-pressed="true"` and changes the label
      to **Resume**; pressing **Resume** continues from the same point. Opening
      a dialog or leaving the Match Room also pauses the timer.
- [ ] **No layout jump:** the stage panels share one grid area and fixed offer
      slots, so the console, caption and footer do not move when offers appear
      or steps change.
- [ ] **Reduced motion** (`prefers-reduced-motion: reduce`): step 4 "Booked" is
      shown immediately as a static final frame, it does not change after 2.5s,
      and the Pause button is hidden.
- [ ] **Mobile:** at 393×852, 375×667 and 320×568 the Match Room fits above the
      scene footer, tabs and Pause stay tappable, text does not clip
      horizontally, and there is no horizontal page scroll.
- [ ] **CSV:** download produces `naija-freight-<tab>-sample-load.csv` with the
      selected sample load, accepted driver, route, price, `Matched` and
      `accepted`.
- [ ] **Clean run:** 0 console and page errors; `node --check
      public/landing/js/script.js`, `npx tsc --noEmit`, `npm test` and
      `npm run check:overflow` all pass.
