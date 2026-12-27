# RescueMission Design System

Direction: a district control room's working flood map, like a survey map and duty board. A tool for tired officers making fast decisions, not a startup landing page.

## Colour Palette

| Role | Hex | Usage |
| --- | --- | --- |
| Background | `#E9EEF0` | Page canvas and recessed tracks |
| Panel | `#FFFFFF` | Header bar, duty list, side sheet, form rows, logs |
| Ink | `#14232B` | Primary text, headings, key numbers |
| Muted ink | `#4A5D67` | Secondary text, timestamps, metadata (AA contrast) |
| Divider | `#C9D4D9` | Thin `1px` structural borders and row rules |
| Water / action | `#2F6F8F` | Calm primary actions, water references, focus ring, selected marker |
| Critical | `#C62828` | Priority only: critical zones, verified life threat, waiting-time bar |
| Warning | `#E8A317` | Priority only: high priority rules, silent-zone flags, unacked escalation |
| Warning ink | `#8C5E00` | Accessible text pairing for warning states on white backgrounds |

Red (`#C62828`) and amber (`#E8A317`) are strictly reserved for priority states. No purple, no neon, no glow, no gradients, no dark theme.

## Typography

- **Barlow Condensed** (`500`, `600`, `700`) for zone names, score numerals, ranks, and key counts. Use `tabular-nums` for aligned numbers.
- **Barlow** (`400`, `500`, `600`, `700`) for body text, controls, lists, forms, and logs.
- **Noto Sans Devanagari** (`400`, `500`, `600`, `700`) as Hindi-capable fallback across both stacks.
- **Sentence case only.** No `uppercase` / all-caps labels anywhere.

## Layout

- **Top bar:** Compact single-row header with title, simulated-data notice, live counts inline (not a grid of stat cards), IST clock, `Simulate flood`, and `Reset demo`.
- **Main workspace:** Light OpenStreetMap survey map fills most of the screen.
- **Left duty list (desktop):** Tight ranked rows showing rank, zone name, people at risk, time since last report, score, and text priority status.
- **Mobile layout:** Map on top; ranked duty list directly below.
- **Zone details:** Open inside a crisp right-side sheet (`1px` left divider, no blur, no soft shadow) when a row or map zone is selected.
- **Lower strip:** Plain SOS intake row, followed by two hairline-separated columns for alerts (with 30s escalation & acknowledge) and the audit log.

## Signature Element

Every **Critical** zone row in the ranked duty list carries a full-width horizontal waiting-time bar along its bottom edge (`4px` high, `#E9EEF0` track, `#C62828` fill) that fills the longer the zone waits without help. All other elements stay quiet so tired officers scan straight to the most overdue critical zone.

## Shape, Borders, Shadows, Icons & Copy

- **Corners:** `2px` to `4px` (`rounded-sm`).
- **Separation:** Thin `1px` dividers (`#C9D4D9`). Zero soft drop shadows everywhere. Zero glassmorphism or backdrop blur.
- **Buttons:** Say exactly what happens (e.g., `"Send boats to Zone 1"`, `"Recommend units for Zone 4"`, `"Acknowledge alert"`, `"Log SOS report"`, `"Read message"`).
- **Icons:** Simple utilitarian outline icons only (`lucide-react`). No emojis, no sparkle, no robot or brain icons.
- **Copy:** Plain operational language. No filler words such as "AI-powered", "smart", or "seamless".
- **Priority accessibility:** Always show priority with text as well as colour.
- **Keyboard focus:** Visible `2px` solid `#2F6F8F` focus outline with `1px` offset on all interactive controls.

## Motion

Motion is used strictly when the user acts (opening/closing the zone side sheet, selecting a row) or when a priority changes (duty row reorder, waiting-time bar length). No mount fade-in animations across the page.
