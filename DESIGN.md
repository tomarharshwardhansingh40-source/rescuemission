# RescueMission Design System

This file replaces all prior style rules. It defines a **warm, light, high-contrast** civic coordination look built on cream, warm linen, honey bronze, and soft saffron — keeping red strictly reserved for critical emergencies and **Call 112** so urgent items stand out instantly.

## Colour Palette

| Token | Hex | Usage |
| --- | --- | --- |
| Warm cream | `#FFF9F2` | Main canvas beneath faint contour lines |
| Surface white | `#FFFFFF` | Solid, opaque surfaces for all forms, tables, drawers, and data panels |
| Warm linen | `#F5EBDC` | Light navigation sidebar, mobile bottom bar, public top bar, footer band |
| Linen active | `#EBD8BE` | Active navigation row and pressed control fill |
| Honey bronze | `#8F5E21` | Primary brand accent, primary action buttons, open links, Moderate priority |
| Deep bronze | `#6B4516` | Hover state for primary actions, active map border |
| Warm wash | `#F8EFE2` | Subtle selected rows, chips, and quiet bands |
| Soft saffron | `#F0A13B` | Accent highlight, active edge bar, High priority, unverified links |
| Saffron ink | `#7D4700` | Accessible dark saffron text paired on cream or white surfaces |
| Espresso ink | `#2E211D` | Primary body copy, titles, and tabular numbers |
| Warm taupe | `#6B5B4E` | Secondary metadata, timestamps, map disclaimers, Low priority |
| Warm rule | `#DFD1C2` | Thin `1px` borders and hairline dividers |
| Critical red | `#D32F2F` | Reserved **strictly** for Critical priority, verified life threat, blocked links, and Call 112 |
| Critical wash | `#FDECEC` | Light tint behind Critical priority notices |

No other red or maroon tones are used anywhere in the chrome, navigation, hero overlay, or Moderate states.

## Typography

- **Anek Latin** (`500`, `600`, `700`, `800`) paired with **Anek Devanagari** (`500`, `600`, `700`) for display headings, region names, numerals, and key figures (`tabular-nums`).
- **Hind** (`400`, `500`, `600`, `700`, `latin` + `devanagari` subsets) for body text, forms, tables, and buttons.
- Strong size hierarchy between display titles and calm `14–16px` body copy.

## Surfaces & Layout Rules

- **Faint contour background** (`#FFF9F2` cream with low-opacity warm bronze topographic lines) on inner pages.
- **Solid `#FFFFFF` forms, tables, and panels** — zero glassmorphism, zero backdrop blur, zero gradient decoration, zero glow or heavy drop shadows.
- **Varied layouts** instead of rows of identical rounded cards: asymmetric splits, full-width map frames, hairline-divided lists, and alternating photo bands.
- **One main action per screen**; secondary tools stay tucked behind clicks.
- **No emoji, sparkle, or robot icons.** Use plain `lucide-react` outline icons and clear verb buttons.
- **Always label priority with text as well as colour** (`Critical`, `High`, `Moderate`, `Low`).
- **Accessible motion:** Honor `prefers-reduced-motion: reduce`.
- **Keyboard & mobile safety:** Visible `2px solid #8F5E21` focus ring, readable contrast, and zero horizontal scrolling at `360px` or desktop widths.

## Core Operational Rules

- An officer must confirm every dispatch.
- Alerts are clearly labelled as simulated.
- A silent area is never called safe.
- Demo data, demo boundaries, and demo links are explicitly labelled.
- Secret API keys remain strictly server-side.
- Never fake a feature that is not working.
