# RescueMission

**Simple AI-assisted flood rescue coordination dashboard for Indore district, India (Simulated Demo).**

> **Notice:** All zones, reports, responder units, and alerts are **simulated**. No external APIs are called by the dashboard and **no real authorities or emergency services are ever contacted**.

## Single-Page Demo Flow

1. **Submit SOS** — Fill in the top SOS bar (Zone, message, people count, and optional *Verified life threat* toggle) to add a report, immediately recalculate zone priority, and update the dark Leaflet map.
2. **Inspect Priority & Score Reasons** — Click any zone in the Ranked Zones list or on the dark OpenStreetMap map to inspect its transparent score out of 100:
   - Immediate threat to life: **35**
   - People affected: **20**
   - Vulnerable people: **15**
   - Hazard severity & forecast: **15**
   - Isolation & access difficulty: **10**
   - Time without help: **5**
   - Any **verified life-threatening report** automatically escalates the zone to **Critical**.
3. **Recommend Resources** — Click **Recommend resources** in the selected zone's details panel. Busy units (`assigned`, `en_route`, `deployed`, `maintenance`) are **never** assigned.
4. **Approve & Send Simulated Alert** — Click **Approve & Send Simulated Alert** to mark those recommended units busy (`en_route`) and display a **SIMULATED** alert banner and log entry.
5. **Reset** — Click **Reset Demo** in the top header at any time to clear `localStorage` changes and restore the original simulated dataset.

## Tech Stack

- **Next.js** (App Router) & **TypeScript**
- **Tailwind CSS**
- **Framer Motion**
- **lucide-react**
- **react-leaflet** & **Leaflet** with OpenStreetMap tiles (dark-styled)
- In-memory React store with `localStorage` persistence (no database or login)

## Simulated Demo Data

- **8 Zones** across Indore (Rajwada & Kanh Riverfront, Khajrana, Bhawarkua, Pipliyahana, Rau Bypass, Vijay Nagar / Scheme 78, Sirpur Wetland Fringe [Silent Zone], Palasia & Geeta Bhawan)
- **30 Reports** (verified, unverified, duplicate, merged)
- **21 Resources** (5 rescue teams, 5 boats, 4 ambulances, 5 supply caches, 2 emergency shelters)
- **8 Alerts**

## Run Steps

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Copy env template (no keys are required for the demo)
cp .env.example .env.local

# 3. Start development server
npm run dev

# Or run the production build locally
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000).

## Reference

Built from [`prd.md`](./prd.md) — AI Disaster Rescue Coordination System Draft v0.1.
