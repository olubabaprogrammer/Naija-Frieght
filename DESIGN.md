# Design direction

This is the visual system for Naija Freight. It was started on the landing page
and is meant to be reused on every later page. The rules here are the source of
truth for new styling work.

## Direction

Calm mint backdrop, content on tiles, one bold moment. The page should read as
a working freight tool, not a generic SaaS template: consignment notes, route
lines and stage order are real parts of the product and are used as visual
material. Depth comes from colour and size, not from a shadow under every card.
The single accent (palm-oil amber) is reserved for the MATCHED stamp and one
tile, so it keeps its meaning.

Principles:

1. One bold moment per page. On the landing page it is the fit check ticking to
   MATCHED; everything else is quiet.
2. Tiles have roles. Size and radius say what a tile is; no repeated card.
3. Honest copy. No invented statistics, testimonials or logos, and never claim
   live GPS: the driver marks each stage.
4. Colour and size make depth; shadows are rare and soft.
5. Every control says what it does, and every interactive target is at least
   44px.

## Tokens

All tokens live in `:root` in `app/globals.css`.

### Colour

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#ddefe4` | Mint page backdrop |
| `--bg-deep` | `#cfe6d8` | A tile that should sit back |
| `--surface` | `#fcfdfb` | Tile white |
| `--surface-soft` | `#f2f7f2` | Quiet inset |
| `--border` / `--rule` | `#d5dad2` | Hairlines |
| `--text` | `#1e2b36` | Asphalt text and the dark tile |
| `--muted` | `#51606a` | Secondary text |
| `--primary` | `#2e7d4f` | Leaf green: primary buttons, success |
| `--primary-dark` | `#256640` | Hover / strong green text |
| `--primary-soft` | `#e3f2e7` | Matched / current backgrounds |
| `--accent` | `#e6951a` | Palm-oil amber: one tile and the stamp |
| `--accent-soft` | `#fceed3` | Held / pending backgrounds |
| `--link` | `#2d4fa3` | Links and focus |
| `--link-dark` | `#23408a` | Link hover |
| `--danger` | `#b42318` | Errors |
| `--danger-soft` | `#fbe9e7` | Error backgrounds |

Amber is never used as text on white. Use asphalt text on an amber fill.

### Type

- Headings: `--font-heading` (Barlow Condensed, 500/600/700).
- Body: `--font-body` (Public Sans, 400/500/600/700).
- Both are loaded with `next/font/google` in `app/layout.tsx`.
- Scale: `--text-xs` 0.75rem, `--text-sm` 0.875rem, `--text-base`
  `clamp(1rem, 0.4vw + 0.9rem, 1.125rem)`, `--text-lg`,
  `--text-xl`, `--text-2xl`, `--text-hero`
  `clamp(2.5rem, 6vw, 4.25rem)`.
- Body line length stays under 75 characters; body line-height 1.6.

### Spacing, radii and other tokens

- Spacing: `--space-2xs` 4px through `--space-3xl` 64px.
- Radii by role: controls `--radius-xs` 10px; small tiles `--radius-sm` 14px;
  medium tiles `--radius-md` 20px; large tiles `--radius-lg` 28px; hero and
  closing tiles `--radius-xl` 36px; pills `--radius-pill`.
- Motion: `--dur` 180ms, `--ease` `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- Shadows: `--shadow-float` for the floating nav and menus,
  `--shadow-soft` when a small lift is really needed. Prefer none.
- Focus: `--focus` carbon blue. Every control uses a visible 3px focus ring.

## Reusable classes

| Class | What it does |
| --- | --- |
| `.container` | Narrow page column (auth and small forms). |
| `.container--wide` | Wider single column. |
| `.stack` | Vertical flex with the standard gap. |
| `.surface` | White bordered rounded panel. |
| `.btn`, `.btn-primary`, `.btn-quiet`, `.btn-dark`, `.btn-link` | Buttons and links that look like buttons. |
| `.badge` + `.badge--matched`, `--pending`, `--declined`, `--held`, `--released`, `--disputed`, `--failed`, `--refunded` | Status pills. |
| `.chip` | Small neutral label. |
| `.field` | Label + input group (already used by all forms). |
| `.bento` | The 12-column grid. |
| `.tile` + `--hero`, `--media`, `--match`, `--step`, `--feat1..3`, `--cta` | Bento tiles. |
| `.tile--amber`, `.tile--asphalt` | Tone modifiers for the single amber and dark tiles. |
| `.tile-notch` | Concave corner with a backdrop-coloured disc; pair with a small `.tile__insert` round tile. |

Older class names (`.card`, `.section`, `.button`, `.page`, `.grid-2`, `.badge`)
still work and were restyled through the tokens. Do not remove them; later
passes restyle pages incrementally.

## Building a dashboard overview as bento tiles

Use the same grid and the same roles, with fewer and calmer tiles than the
landing page:

```tsx
<div className="bento overview-bento">
  <section className="tile tile--hero">
    <p className="tile__eyebrow">Farmer dashboard</p>
    <h1>Welcome, Ada</h1>
    <div className="landing-actions">
      <Link className="btn btn-primary" href="/farmer/loads/new">
        Post a load
      </Link>
    </div>
  </section>

  <section className="tile tile--feat1">
    <h2 className="tile__title">Open loads</h2>
    <p className="tile__body">3 waiting for a truck</p>
  </section>

  <section className="tile tile--feat2 tile--amber">
    <h2 className="tile__title">Needs you</h2>
    <p className="tile__body">1 request ready to pay</p>
  </section>
</div>
```

Give the overview its own `grid-template-areas` in a scoped rule if the
landing areas do not fit. Keep the mint backdrop, white surfaces, the radius
roles, and at most one amber and one asphalt tile per page.

## Rules for later passes

- Work page by page. Keep every link, route, action, query and test working.
- Reuse tokens and the classes above; add a new component class only when the
  existing ones cannot express the role.
- Plain CSS in `app/globals.css` only. No inline styles, no CSS framework, no
  new npm packages (next/font and next/image are allowed).
- Keep the floating pill navigation. It is shared, so fix it once.
- Amber stays rare: one amber tile and the MATCHED stamp on a page at most.
- Status colours: matched/released green, pending/held amber, declined/failed/
  disputed red, refunded neutral.
- No all-caps tracked labels, no middle-dot strings, no arrow on every button,
  no gradient decoration, no identical shadow under every tile, no
  fade-and-slide on every section.
- Check every page at 320px to 1440px with `npm run check:overflow`, and keep
  keyboard focus visible.
- Respect `prefers-reduced-motion`: show the final state of any sequence.
- Light mode only.
