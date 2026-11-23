# Responsive fixes — progress

Resume file for the whole-app responsiveness task. Update after every step.

## Status snapshot (checked at resume)

- `npx tsc --noEmit`: passes
- `npm test`: 337 tests pass
- `npm run build`: passes
- No file is half-edited at this point.

## Step 1 — Investigate and report overflow sources

Status: DONE (investigated; root causes addressed in globals.css foundation)

The foundation rules in `app/globals.css` cover the reported classes: fixed
widths, flex/grid children, long unbroken strings, tables, maps, nav, dashboard
shell and tab bar, modals, cards and badges, forms and filters, landing and
demo.

## Step 2 — Foundation in globals.css

Status: DONE

Evidence: global `box-sizing: border-box`, `overflow-wrap: anywhere` on text
containers, `min-width: 0` on flex/grid children, `minmax(min(100%, …), 1fr)`
grid columns, `.table-scroll` with `overflow-x: auto`, images/svg/video
`max-width: 100%` + `height: auto`, responsive map height, `clamp()` type and
spacing, breakpoints at 480 / 768 / 1024 / 1280px, 44px tap targets.

Files: `app/globals.css`.

## Step 3 — Shared FormMessage for every success/error message

Status: DONE

Evidence: `app/components/form-message.tsx` exists and is used by every form
and page. `grep -rn "alert" app --include=*.tsx` now only matches the role in
the component itself; no `.alert` markup remains.

Files changed to finish it: `app/farmer/loads/[id]/page.tsx`,
`app/farmer/page.tsx`, `app/farmer/requests/page.tsx`,
`app/farmer/shipments/page.tsx`, `app/marketplace/loads/page.tsx`,
`app/marketplace/loads/[loadId]/page.tsx`, `app/marketplace/trucks/page.tsx`,
`app/marketplace/trucks/[tripId]/page.tsx`, `app/payments/callback/page.tsx`,
`app/shipments/[matchId]/page.tsx`, `app/truck-owner/page.tsx`,
`app/truck-owner/requests/page.tsx`, `app/truck-owner/shipments/page.tsx`,
`app/truck-owner/trips/new/page.tsx`, `app/truck-owner/trips/page.tsx`,
`app/truck-owner/trucks/new/page.tsx`, `app/truck-owner/trucks/page.tsx`.

## Step 4 — Automatic overflow check

Status: DONE

`playwright` is a dev dependency, `scripts/check-overflow.ts` and the
`check:overflow` npm script exist. Run against `next start` on port 3100: all
20 route/width combinations passed (no horizontal overflow), including the
injected long-string fixture.

## Step 5 — Docs and checks

Status: DONE

`PROJECT_STATE.md` has the responsive layout + FormMessage + check:overflow
documentation and the new command. `TEST_PLAN.md` has the manual responsive
checklist (320/375/768/1280 as farmer, truck owner and admin, long error
message, no sideways scroll). Final `npx tsc --noEmit`, `npm test` (337 pass)
and `npm run build` all pass.

## Final state

All five steps DONE. Nothing is half-edited.

Responsiveness files changed in this resumed session:
`app/globals.css` (foundation, from earlier session), `RESPONSIVE_PROGRESS.md`,
`app/components/form-message.tsx` (from earlier session), the 17 page files
listed in step 3, `scripts/check-overflow.ts`, `package.json`,
`package-lock.json`, `PROJECT_STATE.md`, `TEST_PLAN.md`.

## Older, unrelated changes in the working tree (leave alone)

- Number-input work: `lib/forms/`, `lib/actions/helpers.ts` (+ test),
  `lib/trucks/validate.ts`, number props in forms.
- Duplicate trips/loads/plates: `lib/trips/`,
  `supabase/migrations/013_marketplace_duplicates.sql`, `scripts/diagnose-trips.ts`,
  `app/components/pending-submit-button.tsx`, the pending-submit/duplicate
  changes in `lib/actions/*` and `PROJECT_STATE.md` 013 section.
- `TEST_PLAN.md` duplicate-trips section.
