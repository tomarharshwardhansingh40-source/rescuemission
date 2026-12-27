# RescueMission

**Mission-control flood rescue coordination dashboard for Indore district, India (Simulated Demo).**

> **Notice:** All zones, reports, responder units, and alerts are **simulated**. Dispatch alerts **never** contact real authorities or emergency services.

## Features

- **Mission Control UI:** Glass panels, atmospheric dark tactical canvas, live stats bar, live IST clock, pulsing critical zone beacons on the map and priority queue, smooth Framer Motion transitions, and responsive mobile-first layout.
- **Dark Leaflet Map (OpenStreetMap tiles):** Shows all 8 Indore flood zones colored by priority (`Critical`, `High`, `Moderate`, `Low`), dashed outline for Silent Zones, pulsing critical zone rings, and toggleable report/unit layers.
- **Transparent Zone Scoring (out of 100):**
  - Immediate threat to life: **35**
  - People affected: **20**
  - Vulnerable people: **15**
  - Hazard severity & forecast: **15**
  - Isolation & access difficulty: **10**
  - Time without help: **5**
  - Any **verified life-threatening report** automatically escalates the zone to **Critical**.
- **Server-Side Gemini Triage Route (`POST /api/triage`):**
  - Reads SOS messages in **Hindi**, **English**, or **Hinglish**.
  - Returns strictly validated JSON: `people`, `vulnerablePeople`, `needs`, `urgency`, `possibleDuplicate`, `language`, and `summary`.
  - Reads `GEMINI_API_KEY` and `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`) strictly on the server via the `x-goog-api-key` header.
  - Falls back cleanly to local Hindi/English/Hinglish keyword rules if the key is missing or the API call fails. The SOS form works normally without clicking AI Parse.
- **End-to-End Local Demo Flow:**
  1. **Submit SOS** (optional **AI Parse** button or direct submit) to add a report and update zone scores & map immediately.
  2. **Recommend resources** for the selected zone (never assigns a busy unit).
  3. **Approve, Edit, or Reject** the recommended units (with logged reasons). Approving marks units busy (`en_route`) and raises a **SIMULATED** alert banner.
  4. **Alert acknowledgement & 30s auto-escalation:** Acknowledge unacknowledged alerts before the 30-second countdown expires, or watch them auto-escalate.
  5. **Silent zone "Check now" flags:** Trigger verification patrols for low-data hazard zones without downgrading their priority.
  6. **Audit Log:** Every report, override, dispatch decision, silent-zone check, alert acknowledgement, and escalation is logged in IST.
  7. **Simulate flood** injects a realistic rainfall & SOS surge wave to test live re-ranking.
  8. **Reset Demo** clears `localStorage` and restores the initial simulated dataset.

## Simulated Demo Data

- **8 Zones** across Indore (Rajwada & Kanh Riverfront, Khajrana, Bhawarkua, Pipliyahana, Rau Bypass, Vijay Nagar / Scheme 78, Sirpur Wetland Fringe [Silent Zone], Palasia & Geeta Bhawan)
- **30 Reports** (verified, unverified, duplicate, merged)
- **21 Resources** (5 rescue teams, 5 boats, 4 ambulances, 5 supply caches, 2 emergency shelters)
- **8 Alerts**

## Run Steps

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Enable live Gemini SOS parsing
cp .env.example .env.local
# Add GEMINI_API_KEY and GEMINI_MODEL=gemini-3.5-flash-lite inside .env.local

# 3. Start development server
npm run dev

# Or build and run production
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000).

> **Security:** `.env*` files are excluded by `.gitignore`. Never commit `.env.local` or API keys.

## Reference

Built from [`prd.md`](./prd.md) — AI Disaster Rescue Coordination System Draft v0.1.
