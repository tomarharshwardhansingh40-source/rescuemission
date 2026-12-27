# RescueMission Design System

This file replaces all prior style rules. It defines a calm, high-contrast civic coordination look for RescueMission built around maroon, saffron, and warm cream so tired officers and citizens in stress can scan information fast on both `360px` phones and desktop monitors.

## Colour Palette

| Token | Hex | Usage |
| --- | --- | --- |
| Maroon | `#6E1F28` | Primary brand, navigation bar, primary actions, active structural anchors |
| Deep maroon | `#4A131A` | Sidebar divider edge, hero scrim base, active navigation row |
| Maroon wash | `#F3E6E7` | Selected rows, active filter chips, calm subtle bands |
| Saffron | `#F08A24` | Accent highlight, active edge indicator, warning/unverified status |
| Saffron ink | `#8A4500` | Accessible dark saffron text paired on cream or white surfaces |
| Cream | `#FFF9F2` | Inner-page canvas beneath faint contour lines |
| Surface white | `#FFFFFF` | Solid, opaque surfaces for all forms, tables, drawers, and data panels |
| Brown text | `#2E211D` | Primary body copy, titles, and tabular numbers |
| Muted brown | `#695650` | Secondary metadata, timestamps, map disclaimers |
| Warm rule | `#DFD1C8` | Thin `1px` borders and hairline dividers |
| Critical red | `#D32F2F` | Reserved strictly for critical priority, verified life threat, blocked links, and Call 112 |
| Critical wash | `#FDECEC` | Light tint behind critical priority notices |

Red (`#D32F2F`) is used **only** for critical priority, blocked/life-threat states, and emergency **Call 112**.

## Typography

- **Anek Latin** (`500`, `600`, `700`, `800`) paired with **Anek Devanagari** (`500`, `600`, `700`) for display headings, region names, numerals, and key figures (`tabular-nums`).
- **Hind** (`400`, `500`, `600`, `700`, `latin` + `devanagari` subsets) for body text, forms, tables, and buttons.
- Strong size hierarchy between display titles and calm `14–16px` body copy.

## Surfaces & Layout Rules

- **Faint contour background** (`#FFF9F2` cream with low-opacity warm maroon topographic lines) on inner pages.
- **Solid `#FFFFFF` forms, tables, and panels** — zero glassmorphism, zero backdrop blur, zero gradient decoration, zero glow or heavy drop shadows.
- **Varied layouts** instead of rows of identical rounded cards: asymmetric splits, full-width map frames, hairline-divided lists, and alternating photo bands.
- **One main action per screen**; secondary tools stay tucked behind clicks.
- **No emoji, sparkle, or robot icons.** Use plain `lucide-react` outline icons and clear verb buttons.
- **Always label priority with text as well as colour** (e.g. `Critical`, `High`, `Moderate`, `Low`).
- **Accessible motion:** Honor `prefers-reduced-motion: reduce`.
- **Keyboard & mobile safety:** Visible `2px solid #6E1F28` focus ring, readable contrast, and zero horizontal scrolling at `360px` or desktop widths.

## Core Operational Rules

- An officer must confirm every dispatch.
- Alerts are clearly labelled as simulated.
- A silent area is never called safe.
- Demo data, demo boundaries, and demo links are explicitly labelled.
- Secret API keys remain strictly server-side.
- Never fake a feature that is not working.
