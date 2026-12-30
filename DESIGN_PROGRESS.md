# Design pass 1 progress

Visual redesign of the freight app, starting with the landing page and the
shared design system. This file is the resume point: if the session stops, read
this first and continue from the first step that is not `Done`.

## Status

| Step | What | Status |
| --- | --- | --- |
| 1 | Design plan written and reviewed against the brief | Done |
| 2 | Design system tokens + reusable classes in `globals.css` | Done |
| 3 | Navigation restyled as a floating pill | Done |
| 4 | Landing page rebuilt as a bento grid | Done |
| 5 | Quality floor (overflow, focus, contrast, motion, semantics) | Done |
| 6 | Screenshot critique + fixes + checks + build | Done |
| 7 | `DESIGN.md`, `PROJECT_STATE.md` note, `TEST_PLAN.md` checklist | Done |

---

## 1. Design plan

### Palette

| Token | Hex | Use |
| --- | --- | --- |
| Mint backdrop | `#DDEFE4` | Page background |
| Mint deep | `#CFE6D8` | One or two tiles that need to sit back a little |
| Tile white | `#FCFDFB` | Most tiles and surfaces |
| Asphalt | `#1E2B36` | Text, the one dark tile, dark primary nav button |
| Carbon blue | `#2D4FA3` | Links and focus |
| Palm-oil amber | `#E6951A` | One tile and the MATCHED stamp only |
| Leaf green | `#2E7D4F` | Success / matched / primary button |
| Rule | `#D5DAD2` | Hairlines and quiet borders |
| Error red | `#B42318` | Errors |

Contrast notes: asphalt on mint and on white is very high; carbon blue on white
and on mint is above 5:1; amber is only used as a fill with asphalt text (never
amber text on white); the primary leaf green carries white text at about 5:1.

### Type roles and scale

- Headings: **Barlow Condensed** (600/700), tight leading, sentence case.
- Body: **Public Sans** (400/500/600), 16 to 18px, line length under 75
  characters.
- Loaded with `next/font/google` in `app/layout.tsx` and exposed as
  `--font-heading` / `--font-body`.
- Scale (clamp): hero `clamp(2.5rem, 6vw, 4.25rem)`, xl
  `clamp(1.75rem, 3vw, 2.5rem)`, lg `clamp(1.25rem, 1.6vw, 1.5rem)`, base
  `clamp(1rem, 0.4vw + 0.9rem, 1.125rem)`, sm `0.875rem`, xs `0.75rem`.

### Bento concept

The page is one 12-column grid of tiles on the mint backdrop. Tiles vary in
size, radius, background and content role: the headline tile is large and
white, the media tile is mint-deep with a circular cut-out holding the play
button, the match tile is white and holds the single bold moment (the checks
ticking to a MATCHED stamp), the steps are small numbered tiles (a real
sequence), the features are three different sizes (white, amber, asphalt), and
the closing call to action sits on a low-contrast diamond-plate tile. A small
circular tile set into a concave corner of the hero finishes the interlock.

Radii by role: large `32–36px`, medium `20–28px`, small `14–16px`, controls
`10px`.

#### Desktop wireframe

```
        ( Naija Freight )   Home  Demo  [Log in]  [Sign up]      <- floating pill
mint backdrop
+--------------------------------+  +---------------------------+
| HERO (7 cols, white, r32)      |  | MEDIA (5 cols, mint-deep) |
| Freight matching for Nigeria   |  |  route line + truck SVG   |
| Fill the truck.                |  |                           |
| Move the harvest.              |  |  [>] in a circular cut-out|
| promise + [Try demo][Create]   |  +---------------------------+
|                      (o) notch |  +---------------------------+
+--------------------------------+  | MATCH (5 cols, white)     |
+--------+ +--------+ +--------+    | consignment note          |
| 1 Post | | 2 Fit  | | 3 Paid |    | v checks ... [MATCHED]    |
+--------+ +--------+ +--------+    +---------------------------+
+------------------+ +--------+ +--------+
| FEATURE (6 col)  | | AMBER  | | ASPHALT|
| smart fit checks | | escrow | | staged |
+------------------+ +--------+ +--------+
+-------------------------------------------------------------+
| CTA (12 col, diamond-plate)  [Try demo] [Create an account] |
+-------------------------------------------------------------+
                           plain footer
```

#### Phone wireframe

```
[ floating pill with hamburger ]
+----------------------+
| HERO                 |
| headline + buttons   |
+----------------------+
+----------------------+
| MEDIA (play)         |
+----------------------+
+----------------------+
| MATCH + checks       |
+----------------------+
| How it works         |
+----------------------+
| 1 Post               |
+----------------------+
| 2 Fit                |
+----------------------+
| 3 Paid               |
+----------------------+
| What you get         |
+----------------------+
| FEATURE (white)      |
+----------------------+
| FEATURE (amber)      |
+----------------------+
| FEATURE (asphalt)    |
+----------------------+
| CTA                  |
+----------------------+
       footer
```

### Principles

1. **One bold moment.** The fit checks tick to MATCHED once; everything else
   is calm and still.
2. **Depth from colour and size, not shadow.** Mint, white, deep mint, amber
   and one asphalt tile do the work; shadows are rare and soft.
3. **The layout explains the product.** Consignment note, route line and stage
   order are real freight ideas, not decoration.
4. **Tiles have roles.** Size and radius say what a tile is; no repeated card.
5. **Honest and direct.** No invented numbers, no live-GPS claim, and every
   button says what it does.

### Review against the brief

- Avoided: single coloured/italic headline word, all-caps tracked labels,
  numbering on non-sequences, middle-dot strings, arrows on every button,
  gradient decoration, one shadow under every tile, fade-and-slide on every
  section, hover on everything. Numbering is used only on the real three-step
  sequence.
- Reconsidered and revised: an early sketch had a second amber accent in the
  hero eyebrow. Changed to plain asphalt text so amber stays the single accent
  (one tile plus the stamp).
- Reconsidered and revised: an early sketch put the notch on the hero as pure
  decoration. Changed so the cut-out holds a meaningful small round tile
  ("5 checks") and the media play button sits in its own cut-out, so both
  notches carry content.

---

## 2. Build notes

- `app/layout.tsx`: Barlow Condensed + Public Sans through `next/font/google`,
  exposed as `--font-heading` / `--font-body`.
- `app/globals.css`: new tokens in `:root`, base type/link/focus updates, the
  reusable design-system classes and the bento landing styles (all appended at
  the end so older component classes keep working).
- `app/components/match-card.tsx`: the once-only fit-check sequence (client
  component, reduced motion shows the final state).
- `app/components/landing-page.tsx`: rebuilt as the bento grid. The old
  `hero-scene.tsx` was removed.
- `app/components/site-nav-menu.tsx`: adds the dark primary pill class to
  Sign up / Dashboard / Admin. Behaviour and accessibility are unchanged.
- `DESIGN.md` documents the system; `PROJECT_STATE.md` points new styling work
  at it; `TEST_PLAN.md` has a landing checklist.

## 3. Verification (done)

- Screenshots reviewed at 375px, 768px and 1440px for `/`, plus `/login`,
  `/signup` and `/demo`. Fixes made after review: media caption moved beside
  the play button; eyebrow clears the hero notch; closing tile no longer
  stretches tall on phones; current-page Sign up keeps its dark pill; removed
  the purely decorative sun circle.
- `npm run check:overflow`: all `/`, `/demo`, `/login`, `/signup` widths from
  320 to 1440px pass.
- `npx tsc --noEmit`: pass.
- `npm test`: 337 tests pass.
- `npm run build`: pass.

## 4. What remains for later passes

- Restyle the dashboard, marketplace, shipment, payment and admin pages with
  the tokens and classes in `DESIGN.md`. They are readable now but still use
  the older card/section look.
- Reuse the bento grid for the two dashboards; keep at most one amber and one
  asphalt tile per page.
