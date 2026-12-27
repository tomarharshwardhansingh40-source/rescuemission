import { haversineDistanceKm } from "@/lib/allocation";
import type { GeoPoint, Resource, Zone } from "@/types/rescue";

export type LinkStatus = "open" | "blocked" | "unverified";

export interface RegionPolygon {
  zoneId: string;
  /** Ordered [lat, lng] vertices sharing edges with neighbouring regions */
  vertices: [number, number][];
  /** Normalized 0..1000 x/y coordinates for the Connections network diagram */
  networkPos: { x: number; y: number };
}

export interface RegionLink {
  id: string;
  from: string;
  to: string;
  status: LinkStatus;
  label: string;
}

export interface ConnectedPathResult {
  reachable: boolean;
  pathZoneIds: string[];
  hops: number;
  statusText: string;
}

/**
 * Shared-border demo regions covering Indore urban flood sectors.
 * Vertices are defined on a shared grid so adjacent polygons literally share borders.
 * Explicitly labelled "Demo, not official" across the UI.
 */
const V = {
  // West edge
  NW_OUT: [22.742, 75.786] as [number, number],
  MW_OUT: [22.712, 75.782] as [number, number],
  SW_OUT: [22.662, 75.774] as [number, number],
  SSW_OUT: [22.615, 75.778] as [number, number],
  // West-center seam
  NW_MID: [22.744, 75.838] as [number, number],
  C_NW: [22.732, 75.840] as [number, number],
  C_SW: [22.700, 75.836] as [number, number],
  S_W: [22.668, 75.828] as [number, number],
  SSE_OUT: [22.615, 75.846] as [number, number],
  // Center / East-center seam
  N_TOP: [22.774, 75.872] as [number, number],
  N_MID: [22.740, 75.874] as [number, number],
  C_MID: [22.711, 75.871] as [number, number],
  S_MID: [22.675, 75.882] as [number, number],
  // East seam
  NE_TOP: [22.774, 75.922] as [number, number],
  E_UP: [22.740, 75.899] as [number, number],
  E_MID: [22.715, 75.895] as [number, number],
  SE_MID: [22.685, 75.918] as [number, number],
  // Far east edge
  NE_OUT: [22.752, 75.940] as [number, number],
  E_OUT: [22.716, 75.942] as [number, number],
  SE_OUT: [22.682, 75.936] as [number, number],
  // Far north
  N_WEST: [22.772, 75.842] as [number, number],
};

export const DEMO_REGION_POLYGONS: RegionPolygon[] = [
  {
    zoneId: "Z-07", // Sirpur Wetland Fringe (West)
    vertices: [V.NW_OUT, V.NW_MID, V.C_NW, V.C_SW, V.S_W, V.SW_OUT, V.MW_OUT],
    networkPos: { x: 11, y: 48 },
  },
  {
    zoneId: "Z-01", // Rajwada & Kanh Riverfront (Center)
    vertices: [V.C_NW, V.N_MID, V.C_MID, V.C_SW],
    networkPos: { x: 43, y: 48 },
  },
  {
    zoneId: "Z-06", // Vijay Nagar / Scheme 78 (North)
    vertices: [V.N_WEST, V.N_TOP, V.NE_TOP, V.E_UP, V.N_MID, V.C_NW, V.NW_MID],
    networkPos: { x: 52, y: 16 },
  },
  {
    zoneId: "Z-08", // Palasia & Geeta Bhawan (Mid-East)
    vertices: [V.N_MID, V.E_UP, V.E_MID, V.C_MID],
    networkPos: { x: 67, y: 42 },
  },
  {
    zoneId: "Z-02", // Khajrana Low-Lying Colony (East)
    vertices: [V.E_UP, V.NE_TOP, V.NE_OUT, V.E_OUT, V.E_MID],
    networkPos: { x: 91, y: 30 },
  },
  {
    zoneId: "Z-04", // Pipliyahana Lake Basin (South-East)
    vertices: [V.E_MID, V.E_OUT, V.SE_OUT, V.SE_MID, V.S_MID, V.C_MID],
    networkPos: { x: 82, y: 70 },
  },
  {
    zoneId: "Z-03", // Bhawarkua & Saraswati Belt (South-Center)
    vertices: [V.C_SW, V.C_MID, V.S_MID, V.S_W],
    networkPos: { x: 48, y: 76 },
  },
  {
    zoneId: "Z-05", // Rau Bypass & Pigdamber (South)
    vertices: [V.SW_OUT, V.S_W, V.S_MID, V.SSE_OUT, V.SSW_OUT],
    networkPos: { x: 20, y: 86 },
  },
];

export const INITIAL_REGION_LINKS: RegionLink[] = [
  { id: "L-7-1", from: "Z-07", to: "Z-01", status: "unverified", label: "Dhar Rd corridor (demo)" },
  { id: "L-7-5", from: "Z-07", to: "Z-05", status: "blocked", label: "West ring culvert (demo)" },
  { id: "L-1-6", from: "Z-01", to: "Z-06", status: "open", label: "MG Rd – AB Rd (demo)" },
  { id: "L-1-8", from: "Z-01", to: "Z-08", status: "open", label: "Old Palasia link (demo)" },
  { id: "L-1-3", from: "Z-01", to: "Z-03", status: "blocked", label: "Saraswati bridge (demo)" },
  { id: "L-6-8", from: "Z-06", to: "Z-08", status: "open", label: "AB Rd north (demo)" },
  { id: "L-6-2", from: "Z-06", to: "Z-02", status: "open", label: "MR-10 bypass (demo)" },
  { id: "L-8-2", from: "Z-08", to: "Z-02", status: "open", label: "Khajrana Rd (demo)" },
  { id: "L-8-4", from: "Z-08", to: "Z-04", status: "open", label: "Ring Rd east (demo)" },
  { id: "L-8-3", from: "Z-08", to: "Z-03", status: "open", label: "Navlakha link (demo)" },
  { id: "L-2-4", from: "Z-02", to: "Z-04", status: "unverified", label: "East bund track (demo)" },
  { id: "L-4-3", from: "Z-04", to: "Z-03", status: "open", label: "Tower Chauraha (demo)" },
  { id: "L-3-5", from: "Z-03", to: "Z-05", status: "open", label: "AB Rd south (demo)" },
];

export function getNeighbourIds(zoneId: string, links: RegionLink[]): string[] {
  const set = new Set<string>();
  for (const link of links) {
    if (link.from === zoneId) set.add(link.to);
    else if (link.to === zoneId) set.add(link.from);
  }
  return Array.from(set);
}

/** Map a point (e.g. a rescue unit location) to its closest region ID */
export function findClosestZoneId(point: GeoPoint, zones: Zone[]): string | null {
  if (zones.length === 0) return null;
  let best = zones[0].id;
  let bestDist = Infinity;
  for (const z of zones) {
    const d = haversineDistanceKm(point, z.center);
    if (d < bestDist) {
      bestDist = d;
      best = z.id;
    }
  }
  return best;
}

/**
 * Breadth-first shortest path using strictly OPEN links.
 * Blocked and unverified links are never treated as safe traversable routes.
 * Returns "Cut off: needs boat or air" when no open path reaches targetZoneId.
 */
export function findConnectedPath(
  startZoneId: string,
  targetZoneId: string,
  links: RegionLink[]
): ConnectedPathResult {
  if (startZoneId === targetZoneId) {
    return {
      reachable: true,
      pathZoneIds: [targetZoneId],
      hops: 0,
      statusText: "Unit already staged in this region",
    };
  }

  const adj = new Map<string, string[]>();
  for (const link of links) {
    if (link.status !== "open") continue;
    if (!adj.has(link.from)) adj.set(link.from, []);
    if (!adj.has(link.to)) adj.set(link.to, []);
    adj.get(link.from)!.push(link.to);
    adj.get(link.to)!.push(link.from);
  }

  const visited = new Set<string>([startZoneId]);
  const queue: string[][] = [[startZoneId]];

  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = path[path.length - 1];
    const nextNodes = adj.get(current) ?? [];
    for (const next of nextNodes) {
      if (visited.has(next)) continue;
      const nextPath = [...path, next];
      if (next === targetZoneId) {
        return {
          reachable: true,
          pathZoneIds: nextPath,
          hops: nextPath.length - 1,
          statusText: `Open path (${nextPath.length - 1} hop${nextPath.length - 1 === 1 ? "" : "s"})`,
        };
      }
      visited.add(next);
      queue.push(nextPath);
    }
  }

  return {
    reachable: false,
    pathZoneIds: [],
    hops: -1,
    statusText: "Cut off: needs boat or air",
  };
}

/**
 * Find the nearest free unit to a region AND the open path to reach it.
 * Prefers a reachable free unit when one exists; otherwise returns the closest
 * free unit paired with "Cut off: needs boat or air".
 */
export function findNearestUnitAndPath(
  targetZone: Zone,
  zones: Zone[],
  resources: Resource[],
  links: RegionLink[]
): {
  unit: Resource | null;
  distanceKm: number | null;
  startZoneId: string | null;
  path: ConnectedPathResult;
} {
  const free = resources.filter((r) => r.status === "available");
  if (free.length === 0) {
    return {
      unit: null,
      distanceKm: null,
      startZoneId: null,
      path: {
        reachable: false,
        pathZoneIds: [],
        hops: -1,
        statusText: "No free units available",
      },
    };
  }

  const scored = free
    .map((unit) => {
      const distanceKm = haversineDistanceKm(unit.location, targetZone.center);
      const startZoneId = findClosestZoneId(unit.location, zones) ?? targetZone.id;
      const path = findConnectedPath(startZoneId, targetZone.id, links);
      return { unit, distanceKm, startZoneId, path };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const reachableBest = scored.find((c) => c.path.reachable);
  return reachableBest ?? scored[0];
}
