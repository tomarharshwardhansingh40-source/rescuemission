import { NextRequest, NextResponse } from "next/server";

export interface OsrmRouteOption {
  id: string;
  label: string;
  distanceKm: number;
  durationMin: number;
  coordinates: [number, number][]; // [lat, lng] for Leaflet
  verified: false;
  statusLabel: "Unverified (OSRM)";
}

function parseCoord(value: string | null, min: number, max: number): number | null {
  if (value === null || value.trim() === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

/**
 * Fetches up to 3 real driving route alternatives from the public OSRM server.
 * All returned routes are strictly marked `verified: false` ("Unverified (OSRM)")
 * because road passability during a disaster is never guaranteed.
 * Fails gracefully with an empty array instead of fabricating fake roads.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const fromLat = parseCoord(searchParams.get("fromLat"), -90, 90);
  const fromLng = parseCoord(searchParams.get("fromLng"), -180, 180);
  const toLat = parseCoord(searchParams.get("toLat"), -90, 90);
  const toLng = parseCoord(searchParams.get("toLng"), -180, 180);

  if (
    fromLat === null ||
    fromLng === null ||
    toLat === null ||
    toLng === null
  ) {
    return NextResponse.json(
      { ok: false, routes: [], message: "Valid from/to coordinates are required." },
      { status: 400 }
    );
  }

  const osrmUrl =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${fromLng.toFixed(6)},${fromLat.toFixed(6)};${toLng.toFixed(6)},${toLat.toFixed(6)}` +
    `?alternatives=3&overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const res = await fetch(osrmUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "RescueMissionDemo/1.0 (educational disaster coordination demo)",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({
        ok: false,
        routes: [],
        message:
          "OSRM road service did not respond cleanly. Rely on demo connected-region links until checked in the field.",
      });
    }

    const data = await res.json();
    const rawRoutes: Array<{
      distance?: number;
      duration?: number;
      geometry?: { coordinates?: [number, number][] };
    }> = Array.isArray(data?.routes) ? data.routes.slice(0, 3) : [];

    if (rawRoutes.length === 0) {
      return NextResponse.json({
        ok: false,
        routes: [],
        message: "No driving route returned by OSRM for those points.",
      });
    }

    const routes: OsrmRouteOption[] = rawRoutes
      .map((r, i) => {
        const coords = Array.isArray(r.geometry?.coordinates)
          ? r.geometry!.coordinates.map(
              ([lng, lat]) => [lat, lng] as [number, number]
            )
          : [];
        return {
          id: `osrm-${i + 1}`,
          label: `Route ${i + 1}`,
          distanceKm: +((r.distance ?? 0) / 1000).toFixed(2),
          durationMin: Math.max(1, Math.round((r.duration ?? 0) / 60)),
          coordinates: coords,
          verified: false as const,
          statusLabel: "Unverified (OSRM)" as const,
        };
      })
      .filter((r) => r.coordinates.length >= 2);

    return NextResponse.json({
      ok: routes.length > 0,
      source: "OSRM public server",
      routes,
      message:
        "All OSRM road routes are UNVERIFIED. Confirm flood, debris, and bridge safety before dispatch.",
    });
  } catch {
    return NextResponse.json({
      ok: false,
      routes: [],
      message:
        "Could not reach live OSRM routing right now. No fake routes generated; showing demo region links only.",
    });
  } finally {
    clearTimeout(timer);
  }
}
