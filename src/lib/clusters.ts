import { haversineDistanceKm } from "@/lib/allocation";
import type {
  GeoPoint,
  Report,
  ReportNeed,
  Resource,
  ResourceType,
  SeverityLevel,
  Zone,
} from "@/types/rescue";

export interface ProblemArea {
  id: string;
  problemType: ReportNeed;
  center: GeoPoint;
  radiusMeters: number;
  zoneId: string;
  zoneName: string;
  reportIds: string[];
  reportCount: number;
  peopleAffected: number;
  vulnerableCount: number;
  priority: SeverityLevel;
  nextAction: string;
}

const SEVERITY_RANK: Record<SeverityLevel, number> = {
  critical: 4,
  high: 3,
  moderate: 2,
  low: 1,
};

function reportUrgency(r: Report): SeverityLevel {
  if (r.immediateLifeThreat && r.status === "verified") return "critical";
  if (r.immediateLifeThreat || r.waterDepthCm >= 120) return "high";
  if (r.waterDepthCm >= 70 || r.peopleAffected >= 25) return "moderate";
  return "low";
}

function nextActionForType(type: ReportNeed, priority: SeverityLevel): string {
  const prefix = priority === "critical" ? "Urgent: " : "";
  switch (type) {
    case "boat":
      return `${prefix}Send rescue boat and crew`;
    case "evacuation":
      return `${prefix}Send evacuation team`;
    case "medical":
      return `${prefix}Send ambulance and medics`;
    case "water":
      return `${prefix}Send drinking water tanker`;
    case "food":
      return `${prefix}Send dry ration kits`;
    case "shelter":
      return `${prefix}Open shelter beds and transport`;
    case "power":
      return `${prefix}Request feeder isolation and backup light`;
  }
}

/**
 * Groups active reports of the same primary problem type within `distanceKm`
 * into a single problem area using connected-components clustering.
 */
export function clusterReportsIntoProblemAreas(
  reports: Report[],
  zones: Zone[],
  distanceKm: number
): ProblemArea[] {
  const active = reports.filter(
    (r) => r.status !== "merged" && r.status !== "duplicate"
  );
  const zoneById = new Map(zones.map((z) => [z.id, z]));
  const visited = new Set<string>();
  const areas: ProblemArea[] = [];

  for (let i = 0; i < active.length; i++) {
    const seed = active[i];
    if (visited.has(seed.id)) continue;

    const primaryType: ReportNeed = seed.needs[0] ?? "evacuation";
    const group: Report[] = [];
    const queue: Report[] = [seed];
    visited.add(seed.id);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      group.push(curr);

      for (const candidate of active) {
        if (visited.has(candidate.id)) continue;
        const candType: ReportNeed = candidate.needs[0] ?? "evacuation";
        if (candType !== primaryType) continue;
        if (haversineDistanceKm(curr.location, candidate.location) <= distanceKm) {
          visited.add(candidate.id);
          queue.push(candidate);
        }
      }
    }

    const avgLat = group.reduce((s, r) => s + r.location.lat, 0) / group.length;
    const avgLng = group.reduce((s, r) => s + r.location.lng, 0) / group.length;
    const center: GeoPoint = { lat: avgLat, lng: avgLng };

    const maxDistKm = group.reduce(
      (m, r) => Math.max(m, haversineDistanceKm(center, r.location)),
      0
    );
    const radiusMeters = Math.max(260, Math.round(maxDistKm * 1000 + 220));

    const peopleAffected = group.reduce((s, r) => s + r.peopleAffected, 0);
    const vulnerableCount = group.reduce((s, r) => s + r.vulnerableCount, 0);
    const priority = group.reduce<SeverityLevel>(
      (best, r) =>
        SEVERITY_RANK[reportUrgency(r)] > SEVERITY_RANK[best]
          ? reportUrgency(r)
          : best,
      "low"
    );

    const mainZone = zoneById.get(seed.zoneId);
    areas.push({
      id: `PA-${areas.length + 1}`,
      problemType: primaryType,
      center,
      radiusMeters,
      zoneId: seed.zoneId,
      zoneName: mainZone?.name ?? seed.zoneId,
      reportIds: group.map((r) => r.id),
      reportCount: group.length,
      peopleAffected,
      vulnerableCount,
      priority,
      nextAction: nextActionForType(primaryType, priority),
    });
  }

  return areas.sort((a, b) => {
    if (SEVERITY_RANK[b.priority] !== SEVERITY_RANK[a.priority]) {
      return SEVERITY_RANK[b.priority] - SEVERITY_RANK[a.priority];
    }
    return b.peopleAffected - a.peopleAffected;
  });
}

export interface SilentZoneGroup {
  id: string;
  zones: Zone[];
  center: GeoPoint;
  radiusMeters: number;
  populationAtRisk: number;
  maxMinutesSilent: number;
  lastContactIso: string;
}

/**
 * A zone is silent if it sits in a flood hazard area (hazardSeverity >= 55 or flagged)
 * and has no report or check-in for >= `thresholdMinutes` (30 min normal, 2 min demo).
 * Neighbouring silent zones within 5.5 km are grouped together.
 * Never labels a silent zone safe.
 */
export function groupNeighbouringSilentZones(
  zones: Zone[],
  reports: Report[],
  thresholdMinutes: number,
  nowMs: number
): SilentZoneGroup[] {
  const silentZones = zones.filter((z) => {
    const isHazard = z.hazardSeverity >= 55 || z.isSilentZone;
    if (!isHazard) return false;
    const zoneReports = reports.filter((r) => r.zoneId === z.id);
    const latestReportMs = zoneReports.reduce((max, r) => {
      const t = new Date(r.createdAt).getTime();
      return Number.isFinite(t) && t > max ? t : max;
    }, 0);
    const verifiedMs = new Date(z.lastVerifiedAt).getTime() || 0;
    const latestContactMs = Math.max(latestReportMs, verifiedMs);
    const silentMins =
      latestContactMs > 0
        ? Math.max(0, Math.round((nowMs - latestContactMs) / 60_000))
        : z.minutesWithoutHelp;
    return z.isSilentZone || silentMins >= thresholdMinutes;
  });

  const visited = new Set<string>();
  const groups: SilentZoneGroup[] = [];

  for (const seed of silentZones) {
    if (visited.has(seed.id)) continue;
    const memberZones: Zone[] = [];
    const queue: Zone[] = [seed];
    visited.add(seed.id);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      memberZones.push(curr);
      for (const other of silentZones) {
        if (visited.has(other.id)) continue;
        if (haversineDistanceKm(curr.center, other.center) <= 5.5) {
          visited.add(other.id);
          queue.push(other);
        }
      }
    }

    const avgLat = memberZones.reduce((s, z) => s + z.center.lat, 0) / memberZones.length;
    const avgLng = memberZones.reduce((s, z) => s + z.center.lng, 0) / memberZones.length;
    const center = { lat: avgLat, lng: avgLng };

    const maxDistKm = memberZones.reduce(
      (m, z) => Math.max(m, haversineDistanceKm(center, z.center)),
      0
    );

    const lastContactMs = memberZones.reduce((latest, z) => {
      const t = new Date(z.lastVerifiedAt).getTime() || 0;
      return t > latest ? t : latest;
    }, 0);

    const maxMinutesSilent = memberZones.reduce((max, z) => {
      const zoneReports = reports.filter((r) => r.zoneId === z.id);
      const latestRep = zoneReports.reduce((m, r) => Math.max(m, new Date(r.createdAt).getTime() || 0), 0);
      const lastMs = Math.max(latestRep, new Date(z.lastVerifiedAt).getTime() || 0);
      const mins = lastMs > 0 ? Math.round((nowMs - lastMs) / 60_000) : z.minutesWithoutHelp;
      return Math.max(max, mins);
    }, 0);

    groups.push({
      id: `SG-${groups.length + 1}`,
      zones: memberZones,
      center,
      radiusMeters: Math.max(700, Math.round(maxDistKm * 1000 + 600)),
      populationAtRisk: memberZones.reduce((s, z) => s + z.populationAtRisk, 0),
      maxMinutesSilent,
      lastContactIso: lastContactMs > 0 ? new Date(lastContactMs).toISOString() : seed.lastVerifiedAt,
    });
  }

  return groups.sort((a, b) => b.maxMinutesSilent - a.maxMinutesSilent);
}

export interface AreaShortage {
  zoneId: string;
  zoneName: string;
  severity: SeverityLevel;
  missingNeeds: string[];
  nearestFreeUnit: Resource | null;
  nearestDistanceKm: number | null;
}

function needToResourceType(need: ReportNeed): ResourceType {
  if (need === "boat") return "boat";
  if (need === "medical") return "ambulance";
  if (need === "shelter") return "shelter";
  if (need === "food" || need === "water" || need === "power") return "supply";
  return "team";
}

export function computeAreaShortages(
  zones: Zone[],
  reports: Report[],
  resources: Resource[]
): AreaShortage[] {
  const free = resources.filter((r) => r.status === "available");

  return zones
    .map((zone) => {
      const zoneReports = reports.filter(
        (r) => r.zoneId === zone.id && r.status !== "merged" && r.status !== "duplicate"
      );
      const assigned = resources.filter(
        (r) => r.assignedZoneId === zone.id && r.status !== "available"
      );
      const neededTypes = Array.from(
        new Set(zoneReports.flatMap((r) => r.needs).map(needToResourceType))
      );
      const assignedTypes = new Set(assigned.map((r) => r.type));
      const missingTypes = neededTypes.filter((t) => !assignedTypes.has(t));

      const nearestCandidate = free
        .filter((r) => (missingTypes.length > 0 ? missingTypes.includes(r.type) : true))
        .map((r) => ({ r, dist: haversineDistanceKm(r.location, zone.center) }))
        .sort((a, b) => a.dist - b.dist)[0];

      return {
        zoneId: zone.id,
        zoneName: zone.name,
        severity: zone.severity,
        missingNeeds: missingTypes,
        nearestFreeUnit: nearestCandidate?.r ?? null,
        nearestDistanceKm: nearestCandidate?.dist ?? null,
      };
    })
    .filter((item) => item.missingNeeds.length > 0);
}
