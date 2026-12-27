# RescueMission Design System

Built following the **better-colors** two-tier token architecture: **primitives** (`--neutral-*`, `--plum-*`, `--red-*`, `--orange-*`, `--yellow-*`, `--green-*`) feed **semantic role tokens** (`--color-bg-*`, `--color-text-*`, `--color-border-*`, `--color-accent-*`, `--color-critical-*`, `--color-high-*`, `--color-moderate-*`, `--color-resolved-*`, `--color-low-*`). All colors are written in **hex** to match the project's established notation, and every declared value is in sRGB gamut.

## Typography

- **IBM Plex Sans** (`400`, `500`, `600`, `700`, `latin`) paired with **IBM Plex Sans Devanagari** (`400`, `500`, `600`, `700`, `devanagari`) for both UI headings and body text.

## Color Roles

| Role | Token | Value | On-Color / Text | Meaning |
| --- | --- | --- | --- | --- |
| Page background | `--color-bg-page` | `#FBFAF9` | `#211C1E` | Default canvas beneath faint contour lines |
| Surface | `--color-bg-surface` | `#FFFFFF` | `#211C1E` | Solid opaque panels, forms, tables, popups |
| Sunken / hover | `--color-bg-sunken` | `#F4F1F2` | `#211C1E` | Wells, table stripes, scrollbar track |
| Sidebar | `--color-bg-sidebar` | `#211C1E` | `#FBFAF9` | Officer navigation chrome |
| Primary text | `--color-text-primary` | `#211C1E` | — | Headings, body copy, strong borders |
| Secondary text | `--color-text-secondary` | `#675F62` | — | Metadata, timestamps, disclaimers |
| Accent (one meaning) | `--color-accent-solid` | `#7A2E5D` | `#FFFFFF` | Buttons, links, focus rings, active nav item |
| Critical | `--color-critical-solid` | `#C42B1C` | `#FFFFFF` | Critical priority, blocked links, Call 112 |
| High | `--color-high-solid` | `#F28C28` | `#211C1E` | High priority |
| Moderate | `--color-moderate-solid` | `#F4D35E` | `#211C1E` | Moderate priority |
| Resolved / Open | `--color-resolved-solid` | `#2F6B45` | `#FFFFFF` | Open links, verified/available/resolved states |
| Low | `--color-low-solid` | `#E5E0E2` | `#211C1E` | Low priority (neutral grey) |
| Unverified link | `--color-unverified-solid` | `#5E5659` | `#FFFFFF` | Dotted unverified road/region connections |

Always pair status colors with a **text label** (`Critical`, `High`, `Moderate`, `Low`, `Open`, `Blocked`, `Unverified`, `Verified`, `Available`).

## OKLCH Hue Separation (vs Accent `#7A2E5D`, `H=345.3°`)

| Status | Hex | OKLCH | Hue Diff vs Accent | Check (`>=15°`) |
| --- | --- | --- | --- | --- |
| Critical | `#C42B1C` | `L=0.536 C=0.191 H=30.1°` | `44.8°` | PASS |
| High | `#F28C28` | `L=0.735 C=0.161 H=58.8°` | `73.5°` | PASS |
| Moderate | `#F4D35E` | `L=0.873 C=0.140 H=93.5°` | `108.2°` | PASS |
| Resolved | `#2F6B45` | `L=0.477 C=0.088 H=153.6°` | `168.3°` | PASS |

## Measured Contrast (WCAG 2 & APCA)

| Pair | Foreground | Background | WCAG 2 | APCA Lc | Status |
| --- | --- | --- | --- | --- | --- |
| Primary text on page | `#211C1E` | `#FBFAF9` | `16.12:1` | `100.8` | PASS AAA |
| Primary text on surface | `#211C1E` | `#FFFFFF` | `16.81:1` | `103.7` | PASS AAA |
| Secondary text on page | `#675F62` | `#FBFAF9` | `5.94:1` | `78.0` | PASS AA |
| Secondary text on surface | `#675F62` | `#FFFFFF` | `6.19:1` | `80.9` | PASS AA |
| White on Accent solid | `#FFFFFF` | `#7A2E5D` | `8.84:1` | `-94.1` | PASS AAA |
| Accent text on surface | `#7A2E5D` | `#FFFFFF` | `8.84:1` | `89.6` | PASS AAA |
| Accent text on page | `#7A2E5D` | `#FBFAF9` | `8.48:1` | `86.7` | PASS AAA |
| Accent text on Accent subtle | `#7A2E5D` | `#F8EEF4` | `7.80:1` | `81.1` | PASS AAA |
| White on Critical solid | `#FFFFFF` | `#C42B1C` | `5.66:1` | `-82.0` | PASS AA |
| Critical text on Critical subtle | `#C42B1C` | `#FDECE9` | `4.95:1` | `67.5` | PASS AA |
| Dark text on High solid | `#211C1E` | `#F28C28` | `6.85:1` | `53.9` | PASS AA* |
| Dark text on High subtle | `#211C1E` | `#FEF3E6` | `15.35:1` | `97.5` | PASS AAA |
| Dark text on Moderate solid | `#211C1E` | `#F4D35E` | `11.47:1` | `79.4` | PASS AAA |
| Dark text on Moderate subtle | `#211C1E` | `#FDF7DF` | `15.64:1` | `98.8` | PASS AAA |
| White on Resolved solid | `#FFFFFF` | `#2F6B45` | `6.34:1` | `-86.5` | PASS AA |
| Resolved text on Resolved subtle | `#2F6B45` | `#EBF4EE` | `5.65:1` | `73.4` | PASS AA |
| Dark text on Low solid | `#211C1E` | `#E5E0E2` | `12.88:1` | `86.2` | PASS AAA |
| Secondary text on Low subtle | `#675F62` | `#F4F1F2` | `5.52:1` | `73.0` | PASS AA |
| Unverified grey on surface | `#5E5659` | `#FFFFFF` | `7.12:1` | `84.7` | PASS AAA |
| Inverse text on Sidebar | `#FBFAF9` | `#211C1E` | `16.12:1` | `-102.9` | PASS AAA |

\* `#211C1E` on `#F28C28` passes WCAG 2 AA (`6.85:1`) and APCA bold/large/non-body (`Lc >= 45`), but sits slightly below `Lc 60` for thin small labels. Colors were kept exactly as requested.
