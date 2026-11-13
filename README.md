# Naija Freight

Freight-matching foundation for Nigeria: farmers post loads, truck owners post
trips, and the two are matched by load type and route.

Built with Next.js (App Router, TypeScript), Supabase (auth + Postgres) and
plain CSS in a single `app/globals.css`.

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Supabase

Copy your project URL and anon key from
[Supabase Dashboard -> Project Settings -> API](https://supabase.com/dashboard/project/_/settings/api)
into `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Run the database migration

Open [supabase/migrations/001_init.sql](./supabase/migrations/001_init.sql), copy
its contents into the Supabase SQL editor and run it. This creates the tables,
seeds `load_types` and `load_compatibility`, installs the signup trigger that
creates a `profiles` row, and enables RLS on every table.

### 4. Run the dev server

```bash
npm run dev
```

## Routes

| Route          | Access                                        |
| -------------- | --------------------------------------------- |
| `/signup`      | Public. Email, password, name, phone, role.   |
| `/login`       | Public.                                       |
| `/dashboard`   | Signed-in users; redirects by role.           |
| `/farmer`      | Farmers only.                                 |
| `/truck-owner` | Truck owners only.                            |

`proxy.ts` (Next.js 16's replacement for `middleware.ts`) redirects logged-out
visitors to `/login` and signed-in users away from the auth pages.

## Layout

```
app/
  components/logout-button.tsx  Logout button (server action)
  dashboard/page.tsx            Role-based redirect
  farmer/page.tsx               Farmer dashboard
  truck-owner/page.tsx          Truck owner dashboard
  login/                        Login page + form
  signup/                       Signup page + form
  globals.css                   All styles
lib/
  auth/actions.ts               Signup / login / logout server actions
  auth/session.ts               Current user + profile lookup
  auth/types.ts                 Shared action-state type
  dashboard.ts                  Profile resolution + role redirects
  supabase/client.ts            Browser client
  supabase/server.ts            Server client (cookie-aware)
  supabase/proxy.ts             Session refresh for proxy.ts
  supabase/env.ts               Environment access
proxy.ts                        Route protection
supabase/migrations/001_init.sql  Database schema, seed, trigger, RLS
```
