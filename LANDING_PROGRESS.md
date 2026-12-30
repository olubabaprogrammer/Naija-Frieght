# Landing page rebuild — progress

Isolated visual identity for the public landing page only. All work lives in
`app/components/landing-v2/` with CSS Modules. No global tokens or global
stylesheet rules are changed; the old landing code is removed only after the
new page works.

## Design plan

### Palette (scoped to `.landing`)

| Token | Value | Use |
| --- | --- | --- |
| `--haze` | `#EDEFF3` | Page backdrop, cool pale grey-blue |
| `--chalk` | `#FBFBFA` | Tiles and ticket |
| `--indigo` | `#1B2559` | All text and the primary button |
| `--rule` | `#D9DDE5` | Hairlines |
| `--tomato` | `#E0402F` | Your load only: route marker, sample-load chip |
| `--moss` | `#3F6B4F` | Fit confirmed / matched |
| `--tint-1` | `#E6E9F1` | Large fit tile background |
| `--tint-2` | `#DDE3EF` | Tracking tile background |
| `--tint-3` | `#EFF1F6` | Audience tile background |

One tile only is solid indigo with chalk text (payment held). No warm cream,
no terracotta, no neon, no gradients as decoration.

### Type

- Archivo from `next/font/google`, variable width axis `wdth`, `display: swap`.
- Headlines: expanded width (`font-stretch: 125%`), heavy weight, tight
  leading, sentence case, large (up to about `7rem` on desktop) via `clamp()`.
- Body: normal width, regular weight, 17–18px, line length under 70 characters.
- Scale:
  - Hero h1: `clamp(2.9rem, 7.2vw, 6.8rem)`, line-height `0.94`.
  - Section h2: `clamp(1.9rem, 3.6vw, 3.2rem)`.
  - Tile h3: `clamp(1.25rem, 1.6vw, 1.6rem)`.
  - Body: `clamp(1.0625rem, 0.3vw + 1rem, 1.125rem)` (17–18px).

### Layout

Desktop wireframe (12 columns, left aligned, very generous section gaps):

```
┌──────────────────────────────────────────────────────────────────┐
│ Naija Freight              Home  Try demo  Log in  Sign up        │ quiet nav
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Find a truck                         ┌────────────────────────┐  │
│  going your way.                      │ CONSIGNMENT NOTE       │  │
│                                       │ Load   800 kg tomatoes │  │
│  Post your load or your trip. The     │ Route  Kaduna → Lagos  │  │
│  app checks the fit, shares the        │ Truck  3,200 kg free   │  │
│  price and holds the payment.          │ ✓ carries this type    │  │
│                                       │ ✓ enough space         │  │
│  [Try the demo] [Create an account]   │ ✓ route / deadline     │  │
│  Log in                               │ ✓ mixes safely         │  │
│                                       │                 Matched│  │
│                                       └────────────────────────┘  │
│                                                                  │
│  How it works                                                    │
│  ① Post ────────●────────── ② Match ────── ③ Deliver and get paid│
│                                                                  │
│  ┌──────────── a: fit checks (7) ────────────┐ ┌── b price (5) ─┐ │
│  │ five checks, large, quiet                │ │ Example        │ │
│  └──────────────────────────────────────────┘ └────────────────┘ │
│  ┌─ c held (5, indigo) ─┐ ┌──── d tracking (7) ──────────────┐    │
│  │ Paid                 │ │ route line, tomato marker         │    │
│  │ Held                 │ │ stage buttons                     │    │
│  │ Delivered            │ │                                   │    │
│  │ Released             │ │                                   │    │
│  └──────────────────────┘ └───────────────────────────────────┘    │
│  ┌──────────────── e: farmers + truck owners (12) ─────────────┐    │
│  │ Farmers [button]          Truck owners [button]             │    │
│  └──────────────────────────────────────────────────────────────┘    │
│                                                                  │
│  Move the harvest. Fill the truck.                               │
│  [Try the demo] [Create an account]  Log in                      │
│                                                                  │
│  Naija Freight. Freight matching for Nigerian farms and trucks.  │
└──────────────────────────────────────────────────────────────────┘
```

Phone wireframe (single column, vertical route line):

```
┌──────────────────────┐
│ Naija Freight    ☰   │
├──────────────────────┤
│ Find a truck         │
│ going your way.      │
│                      │
│ Post your load or…   │
│ [Try the demo]       │
│ [Create an account]  │
│ Log in               │
│                      │
│ ┌ consignment note ┐ │
│ │ 800 kg tomatoes  │ │
│ │ Kaduna → Lagos   │ │
│ │ ✓ checks         │ │
│ │ Matched          │ │
│ └──────────────────┘ │
│                      │
│ How it works         │
│  │                   │
│  ① Post              │
│  │                   │
│  ● tomato marker     │
│  │                   │
│  ② Match             │
│  │                   │
│  ③ Deliver, paid     │
│                      │
│ a fit checks         │
│ b fair price         │
│ c held (indigo)      │
│ d tracking           │
│ e farmers + owners   │
│                      │
│ Move the harvest.    │
│ Fill the truck.      │
│ [Try the demo]       │
│ [Create account]     │
│                      │
│ footer               │
└──────────────────────┘
```

### Principles

1. One loud object, many quiet ones. The fit-check ticket is the only animated,
   shadowed object; every other surface is flat tone.
2. Lettering like a lorry. Expanded heavy Archivo for headlines, plain Archivo
   for reading, always left-aligned.
3. Air is structure. Few elements per screen, large consistent section gaps,
   no card soup.
4. Depth from tone and size. Indigo tints, one solid indigo tile, varied radii
   by tile size; shadows are rare.
5. Truth in copy. No invented statistics, logos or testimonials; the only
   numbers are the labelled worked example.

### Review against the avoid list

- No warm cream or terracotta: backdrop is cool haze, accent is tomato only as
  the load marker.
- No near-black or neon: indigo is the one dark tone; moss is the only success
  colour.
- No broadsheet, no headline word in another colour or italic, no all-caps
  tracked labels above headings, no middle-dot strings, no arrow on buttons.
- No rows of identical rounded cards: five tiles with different sizes, radii
  and backgrounds; no soft grey shadow on any tile.
- No gradient wash, no stock hero gradient.
- Motion is limited to the hero ticket playing once; sections simply appear.
- Nav is quiet and transparent over the haze with a scoped `:has` selector.

## Steps and status

1. Design plan written and reviewed — **done**
2. Build landing-v2 components and module CSS — **done**
3. Wire `app/page.tsx`, keep session behaviour — **done**
4. Quality floor (responsive, focus, contrast, reduced motion) — **done**
5. Playwright screenshots, lazy-load and CLS checks, critiques and fixes — **done**
6. Run `check:overflow`, `tsc`, tests, build; record First Load JS — **done**
7. Remove old landing code, update `PROJECT_STATE.md` and `TEST_PLAN.md` — **done**

## What the screenshots showed and what changed

Screenshots at 375px and 1440px (full page, then again after scrolling) showed
a calm, spacious page with the intended wide Archivo headline and the ticket as
the one loud object. Fixes made after looking at them:

- The Matched stamp rendered invisible because the `stampOn` class was never
  applied; it now appears when the fifth check lands.
- Small muted text was using opacity, which would fail WCAG AA at 12–14px. All
  quiet text now uses the solid indigo-soft tint instead.
- The truck-owner CTA in the audience tile is now a real button, not only an
  underlined link.
- Removed the four faint tick marks from the tracking island line: they did not
  help align anything and added noise. The line and tomato marker remain.

Responsive checks: no horizontal scroll at 320, 375, 768, 1024 and 1440px.
Keyboard focus is visible (3px ring). Reduced motion shows all five checks and
the stamp immediately. The tracking island is absent from the DOM before scroll
(0 stage buttons, placeholder only) and appears after scrolling, with its own
code-split chunk.

## Measurements

- `npx tsc --noEmit`: clean.
- `npm test`: 29 files, 337 tests passed.
- `npm run check:overflow`: all routes pass at 320–1440px.
- `npm run build`: succeeds (Next 16 Turbopack; the build no longer prints a
  First Load JS table, so the route was measured in the production server).
- `/` First Load JS, before: 139 KB compressed / 459 KB decoded, 7 chunks.
- `/` First Load JS, after: 141 KB compressed / 467 KB decoded, 7 chunks.
- Lazy tracking chunk (loaded only near the section): about 2 KB compressed.
- Layout shift measured with a PerformanceObserver while scrolling: CLS about
  0.004.

## Files

Created:
- `LANDING_PROGRESS.md`
- `app/components/landing-v2/landing-page.tsx`
- `app/components/landing-v2/landing-actions.tsx`
- `app/components/landing-v2/hero.tsx`
- `app/components/landing-v2/fit-ticket.tsx`
- `app/components/landing-v2/how-it-works.tsx`
- `app/components/landing-v2/bento.tsx`
- `app/components/landing-v2/closing.tsx`
- `app/components/landing-v2/lazy-mount.tsx`
- `app/components/landing-v2/tracking-island.tsx`
- `app/components/landing-v2/tracking-route.tsx`
- `app/components/landing-v2/tracking-static.tsx`
- `app/components/landing-v2/landing.module.css`

Changed:
- `app/page.tsx` (imports the new landing page; session logic unchanged)
- `app/globals.css` (removed only the now-unused old landing/bento rules; the
  shared `.landing-actions` rule used by `/demo` and the shared navigation
  rules are kept)
- `PROJECT_STATE.md`
- `TEST_PLAN.md`

Removed:
- `app/components/landing-page.tsx`
- `app/components/match-card.tsx`

The logged-in dashboard path is unchanged in `app/page.tsx`; the new actions
receive the same `dashboardHref`. It could not be exercised against the live
database in this session because the local environment has no demo password or
service-role key, so it is covered by code inspection and the unchanged
`dashboardRedirect` logic.
