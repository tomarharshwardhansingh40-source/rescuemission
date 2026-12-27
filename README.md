# RescueMission

**District flood rescue survey map and duty board for Indore, India (Simulated Demo).**

> **Notice:** All zones, reports, responder units, and alerts are **simulated**. No real authorities or emergency services are ever contacted.

## Pages (Shared Store + `localStorage`)

A slim left sidebar on desktop (bottom navigation bar on mobile) connects all pages to one shared in-memory store with `localStorage` persistence:

- **`/` (Home):** Full-screen Waterline flood rescue photo with animated waterline divider, `Call 112`, **`I need help`**, and **`Officer room`**. Scrolling walks through **Report, Verify, Route, Rescue**, each with a locally saved licensed Wikimedia Commons photo and credit.
- **`/help` (I need help):** Spacious single-action help request form with `Call 112` alert and optional message reader.
- **`/officer` (Officer Overview):** Restored 3-pane duty room layout (ranked zone list with crimson waiting bars, connected-regions `RegionMap`, and zone details) with a direct-neighbour mini maps row below.
- **`/map` (District Map):** Unified connected-regions `RegionMap` with shared-border demo polygons (`"Demo, not official"`), link statuses (`open`, `blocked`, `unverified`, `"Demo connections, not verified roads"`), interactive **`Map / Connections`** view switch, neighbour highlighting, nearest-unit open path calculation (`"Cut off: needs boat or air"` when isolated), and zoom-gated pins (`zoom >= 13`).
- **`/areas` (Similar Areas):** Groups active reports of the same type within a configurable distance (`0.5–3 km`, default `1 km`) into cards with lazy non-draggable mini maps, counts, priority, next action, and type filters.
- **`/silent` (Silent Zones):** Neighbouring flood hazard zones with no report/check-in for `30 min` (`2 min` in demo mode), lazy non-draggable mini maps, population, silence time, last contact, **Send a check team (needs approval)**, and **Mark contacted**. Never labels a silent zone safe.
- **`/analysis` (Analysis):** Live bar charts built solely from app store data (reports over time, reports by type, average wait/response time, needs vs available units), labeled Demo data with one plain sentence under each chart.
- **`/reports` (Reports):** All SOS reports with search, status/zone filters, add SOS form (Hindi/English/Hinglish with optional `Read message` via `/api/triage`), verify / mark unverified, and duplicate actions behind **More actions**.
- **`/zones` (Zones):** Ranked list of all 8 Indore zones with waiting-time bars on critical zones, silent-zone `Check now` flags, and links to individual zone pages.
- **`/zones/[id]` (Zone Detail):** Operational summary, 6-factor score breakdown (35 / 20 / 15 / 15 / 10 / 5), score reasons, verified life-threat Critical rule notice, silent-zone check/verify actions, dispatch recommendation (**Approve**, **Edit**, **Reject** — never assigns busy units), assigned units, and zone reports.
- **`/resources` (Resources):** Rescue teams, boats, ambulances, supplies, and shelters with availability counts, filters, severe-flood access, and live status updates.
- **`/alerts` (Alerts):** Pending dispatch approvals, authority alert status with live 30-second auto-escalation and acknowledgement, and the chronological duty history (audit log).
- **`/complaints` (File a complaint):** Phone-friendly 3-step bilingual (Hindi / English) complaint flow with persistent **`Call 112`** emergency banner, demo disclaimer, optional photo, anonymous filing, and Complaint ID generation.
- **`/track` (Track complaint):** Public status tracker showing `Received`, `Under review`, `Replied`, and `Closed` (Hindi / English). Never displays complainant name or phone publicly.
- **`/complaints/officer` (Officer review view):** Senior officer escalation view (auto-escalates after 30 seconds without reply in demo timing). Officers can reply and close with a written reason, but cannot delete complaints.

## Design Rules

See [`DESIGN.md`](./DESIGN.md) for the **Waterline** visual system (deep river teal `#0F3D3E`, marigold `#F2A900`, mist white `#F4F8F7`, critical red `#C62828` only for emergencies/critical priority, `Anek Latin` + `Anek Devanagari` display, `Hind` body, subtle contour-line background on inner pages, and reduced-motion support).

## Connected-Region Path Tests

```bash
node tests/region-graph.test.mjs
```

Verifies neighbour lookup, shortest open pathfinding, rerouting around blocked links, avoiding unverified links, and `"Cut off: needs boat or air"` isolation detection.

## Gemini Routes (`POST /api/triage` & `POST /api/helpdesk`)

- **`POST /api/triage`:** Reads SOS messages in Hindi, English, or Hinglish and returns validated JSON (`people`, `vulnerablePeople`, `needs`, `urgency`, `possibleDuplicate`, `language`, `summary`).
- **`POST /api/helpdesk`:** Powers the plain-design **Help desk** drawer using Gemini function calling with server-enforced read/report tools, per-IP rate limiting, session memory, `Call 112` safety checks, officer `Confirm`-gated actions, and public privacy isolation.

Both read `GEMINI_API_KEY` and `GEMINI_MODEL` (default `gemini-3.5-flash-lite`) strictly on the server and fall back cleanly if missing or unavailable.

## Run Steps

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY and GEMINI_MODEL
npm run dev                  # development server

# Production build
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000).

## Reference

Built from [`prd.md`](./prd.md) and [`DESIGN.md`](./DESIGN.md).
