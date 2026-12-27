# RescueMission

**Simple AI-assisted flood rescue coordination dashboard for Indore district, India (Simulated Demo).**

> **Notice:** All zones, reports, responder units, and alerts are **simulated**. This project does not replace official emergency services (dial **112** / **108** in India).

## What It Shows (Single Dashboard Page)

- **Dark Leaflet Map (OpenStreetMap tiles):** Shows all 8 Indore flood zones colored by priority (`Critical`, `High`, `Moderate`, `Low`), dashed outline for Silent Zones, plus toggleable report and responder unit markers.
- **Ranked Zone List:** All 8 zones sorted by priority and score out of 100.
- **Zone Details Panel:** Always visible beside the map, showing:
  - Transparent score breakdown out of 100:
    - Immediate threat to life: **35**
    - People affected: **20**
    - Vulnerable people: **15**
    - Hazard severity & forecast: **15**
    - Isolation & access difficulty: **10**
    - Time without help: **5**
  - Automatic escalation rule: **a verified life-threatening report marks a zone Critical**.
  - Plain-language **score reasons**
  - Recommended rescue resources for the selected zone
  - Zone reports with one-click **Verify / Unverify** toggle to see scores update live

## Tech Stack

- **Next.js** (App Router) & **TypeScript**
- **Tailwind CSS**
- **Framer Motion**
- **lucide-react**
- **react-leaflet** & **Leaflet** with OpenStreetMap tiles (dark-styled)
- In-memory store with `localStorage` persistence (no database or login)

## Simulated Demo Data

- **8 Zones** across Indore (Rajwada & Kanh Riverfront, Khajrana, Bhawarkua, Pipliyahana, Rau Bypass, Vijay Nagar / Scheme 78, Sirpur Wetland Fringe [Silent Zone], Palasia & Geeta Bhawan)
- **30 Reports** (verified, unverified, duplicate, merged)
- **21 Resources** (5 rescue teams, 5 boats, 4 ambulances, 5 supply caches, 2 emergency shelters)
- **8 Alerts**

## Run Locally

```bash
npm install
cp .env.example .env.local   # optional: GEMINI_API_KEY and GEMINI_MODEL
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Reference

Built from [`prd.md`](./prd.md) — AI Disaster Rescue Coordination System Draft v0.1.
