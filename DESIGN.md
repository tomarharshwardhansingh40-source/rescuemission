# RescueMission Design System — "Waterline"

Waterline replaces all prior style rules. It is built for clarity under stress across Indore district flood response: calm river tones, unmistakable critical states, generous breathing room, and solid readable surfaces for forms and tables.

## Colour Palette

| Token | Hex | Usage |
| --- | --- | --- |
| Deep river teal | `#0F3D3E` | Primary brand, navigation bar, primary actions, headline anchors |
| Deep river night | `#082425` | Hero overlay base, active sidebar edge |
| Teal wash | `#E3ECEC` | Selected rows, active nav highlight, subtle structural bands |
| Marigold | `#F2A900` | Secondary highlight, waterline accent, silent-zone attention rule, active marker |
| Marigold ink | `#7A5300` | Accessible amber text pairing on light surfaces |
| Mist white | `#F4F8F7` | Inner-page canvas beneath contour-line texture |
| Surface white | `#FFFFFF` | Solid, opaque surfaces for all forms, tables, and data panels |
| Ink | `#0D2021` | Primary body and heading text |
| Muted ink | `#455D5E` | Secondary metadata and timestamps |
| Rule | `#C7D3D2` | Thin `1px` borders and dividers |
| Critical red | `#C62828` | Reserved strictly for critical priority, verified life threat, and Call 112 |
| Critical wash | `#FBEAEA` | Light tint behind critical priority notices |

Red (`#C62828`) is used **only** for critical priority and emergency Call 112.

## Typography

- **Anek Latin** (`500`, `600`, `700`, `800`) paired with **Anek Devanagari** (`500`, `600`, `700`) for display headlines, zone names, story numerals (`01–04`), and tabular key figures (`tabular-nums`).
- **Hind** (`400`, `500`, `600`, `700`) for body copy, forms, tables, and controls.
- Strong size hierarchy between display titles (`clamp(2.5rem, 6vw, 4.75rem)` on hero, `2rem+` on page headings) and calm `14–16px` body copy.

## Opening Page (`HomePage.tsx`)

- Full-screen locally saved flood rescue photo (`hero-flood-rescue.jpg`) with a deep river teal overlay so text has crisp contrast.
- Slow undulating **water-line animation** along the lower edge of the hero (automatically paused under `prefers-reduced-motion: reduce`).
- Top bar keeps **`Call 112`** immediately visible.
- Hero holds one large headline, one concise line, and two actions: **`I need help`** and **`Officer room`**.
- On scroll, four editorial alternating chapters tell the full workflow — **Report**, **Verify**, **Route**, **Rescue** — each with its own locally saved, licensed Wikimedia Commons photograph and visible attribution.

## Inner Pages

- **Subtle contour-line SVG background** on `#F4F8F7` mist white canvas evoking a river basin survey sheet.
- **Plain solid `#FFFFFF` surfaces** for all forms, tables, report queues, and data sheets so text stays effortless to read.
- **Varied layouts** instead of repeated identical card grids: asymmetric splits, full-bleed map bands, hairline-divided ledgers, and editorial zone headers.
- **One main action per screen**; secondary tools stay behind clicks.
- **Motion:** Subtle waterline drift on hero and clean state transitions only. Fully disabled when `prefers-reduced-motion: reduce` is set.
- **Layout safety:** No horizontal scrolling at `360px` or desktop widths. Visible keyboard focus rings (`2px solid #0F3D3E`).
