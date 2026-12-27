# RescueMission Design System

This file defines the current colour palette and contrast rules. Layouts, spacing, typography, and application logic remain unchanged.

## Colour Palette

| Token | CSS Variable | Hex | Usage |
| --- | --- | --- | --- |
| Espresso | `--color-espresso` | `#33231B` | Sidebar (with cream text), mobile bottom bar, headings, primary body ink, dark map borders |
| Sienna | `--color-sienna` | `#9A4A1C` | Main buttons and links |
| Saffron | `--color-saffron` | `#F29F33` | Highlights and active navigation/control item (always paired with `#33231B` dark text) |
| Cream | `--color-cream` | `#FFF9F2` | Main canvas background and text on espresso surfaces |
| White | `--color-white` | `#FFFFFF` | Solid opaque panels, forms, tables, and cards |
| Red | `--color-critical` | `#C9252D` | Strictly reserved for Critical priority, blocked links, and **Call 112** |
| Green | `--color-resolved` | `#3F6B45` | Strictly reserved for open links and resolved/verified status |
| Pale gold | `--color-moderate` | `#F3D58A` | Moderate priority regions and badges (dark `#33231B` border & text) |
| Light sand | `--color-low` | `#E8DED0` | Low priority regions, badges, and subtle neutral bands (dark `#33231B` text) |
| Unverified grey | `--color-unverified` | `#59524D` | Unverified dotted links and neutral metadata |
| Muted brown | `--color-muted` | `#5E4E45` | Secondary metadata and timestamps |
| Warm rule | `--color-rule` | `#D8C9BA` | Thin `1px` borders and dividers |

## Map Rules

- **Region fills** (all with dark `#33231B` borders and readable text labels):
  - **Critical:** Red `#C9252D`
  - **High:** Saffron `#F29F33`
  - **Moderate:** Pale gold `#F3D58A`
  - **Low:** Light sand `#E8DED0`
- **Link styles:**
  - **Open:** Green `#3F6B45`, solid line
  - **Blocked:** Red `#C9252D`, dashed line
  - **Unverified:** Grey `#59524D`, dotted line

## Verified WCAG AA Contrast Ratios

| Pairing | Ratio | Status |
| --- | --- | --- |
| Cream `#FFF9F2` on Espresso `#33231B` (sidebar) | `14.38:1` | PASS (AAA) |
| Espresso `#33231B` on Saffron `#F29F33` (active item) | `7.00:1` | PASS (AAA) |
| White `#FFFFFF` on Sienna `#9A4A1C` (main button) | `6.23:1` | PASS (AA+) |
| Sienna `#9A4A1C` on Cream `#FFF9F2` (links) | `5.96:1` | PASS (AA+) |
| Espresso `#33231B` on Cream `#FFF9F2` (headings/body) | `14.38:1` | PASS (AAA) |
| White `#FFFFFF` on Red `#C9252D` (Call 112) | `5.55:1` | PASS (AA+) |
| Red `#C9252D` on `#FDECEC` (critical wash) | `4.86:1` | PASS (AA) |
| White `#FFFFFF` on Green `#3F6B45` (resolved) | `6.18:1` | PASS (AA+) |
| Espresso `#33231B` on Pale gold `#F3D58A` (Moderate) | `10.52:1` | PASS (AAA) |
| Espresso `#33231B` on Light sand `#E8DED0` (Low) | `11.30:1` | PASS (AAA) |
| Unverified grey `#59524D` on White `#FFFFFF` | `7.67:1` | PASS (AAA) |

## Typography & Accessibility

- **Anek Latin** + **Anek Devanagari** for display headings, region names, and tabular numbers.
- **Hind** (`latin` + `devanagari`) for body copy, forms, and controls.
- Solid surfaces, visible keyboard focus (`2px solid #9A4A1C`), no decorative gradients, glow, glass, emoji, or robot icons.
- Always pair status colour with text labels.
