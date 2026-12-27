import { DISASTER_CONFIGS, getDominantDisasterType } from "@/lib/disasters";
import type {
  AllocationRecommendation,
  GeoPoint,
  Report,
  Resource,
  ResourceType,
  Zone,
} from "@/types/rescue";

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return +(2 * R * Math.asin(Math.sqrt(h))).toFixed(2);
}

function preferredResourceTypesForZone(zone: Zone, reports: Report[]): ResourceType[] {
  const zoneReports = reports.filter(
    (r) => r.zoneId === zone.id && r.status !== "merged" && r.status !== "duplicate"
  );
  const dominantDisaster = getDominantDisasterType(
    zoneReports,
    zone.disasterType ?? "flood"
  );
  if (dominantDisaster !== "flood") {
    return DISASTER_CONFIGS[dominantDisaster].preferredResources;
  }
  const needs = new Set(zoneReports.flatMap((r) => r.needs));
  const preferred: ResourceType[] = [];

  if (zone.accessDifficulty === "severe" || needs.has("boat")) {
    preferred.push("boat");
  }
  if (zone.isSilentZone || needs.has("evacuation") || zone.severity === "critical") {
    preferred.push("team");
  }
  if (needs.has("medical")) {
    preferred.push("ambulance");
  }
  if (needs.has("food") || needs.has("water") || needs.has("power")) {
    preferred.push("supply");
  }
  if (preferred.length === 0) {
    preferred.push("team", "supply");
  }
  return preferred;
}

/**
 * Generates transparent AI-assisted allocation recommendations based on:
 * zone priority, distance, capacity, access constraints, and reported needs.
 * Officers must approve, edit, or reject every dispatch recommendation.
 */
export function generateRecommendations(
  zones: Zone[],
  resources: Resource[],
  reports: Report[],
  existing: AllocationRecommendation[] = []
): AllocationRecommendation[] {
  const preservedDecisions = existing.filter((rec) => rec.status !== "pending");
  const availableResources = resources.filter((r) => r.status === "available");

  const priorityZones = [...zones]
    .filter((z) => z.severity === "critical" || z.severity === "high" || z.isSilentZone)
    .sort((a, b) => b.score - a.score);

  const usedResourceIds = new Set<string>(
    preservedDecisions
      .filter((d) => d.status === "approved" || d.status === "edited")
      .map((d) => d.overrideResourceId || d.resourceId)
  );

  const fresh: AllocationRecommendation[] = [];

  for (const zone of priorityZones) {
    const preferredTypes = preferredResourceTypesForZone(zone, reports);

    // Pick top 1–2 recommendations for critical/high zones
    const targetCount = zone.severity === "critical" ? 2 : 1;
    let addedForZone = 0;

    for (const type of preferredTypes) {
      if (addedForZone >= targetCount) break;
      if (
        preservedDecisions.some(
          (d) =>
            d.zoneId === zone.id &&
            d.resourceType === type &&
            (d.status === "approved" || d.status === "edited")
        )
      ) {
        continue;
      }

      const candidates = availableResources
        .filter((r) => r.type === type && !usedResourceIds.has(r.id))
        .map((r) => {
          const distanceKm = haversineDistanceKm(r.location, zone.center);
          const accessPenalty =
            zone.accessDifficulty === "severe" && !r.canAccessSevere ? 40 : 0;
          const speedKmh =
            r.type === "boat" ? 18 : r.type === "ambulance" ? 28 : 24;
          const eta = Math.max(
            6,
            Math.round((distanceKm / speedKmh) * 60 + (zone.accessDifficulty === "severe" ? 8 : 3))
          );
          const fitScore =
            100 -
            distanceKm * 6 -
            accessPenalty +
            Math.min(18, r.capacity * 0.4);
          return { resource: r, distanceKm, eta, fitScore };
        })
        .sort((a, b) => b.fitScore - a.fitScore);

      if (candidates.length === 0) continue;

      const best = candidates[0];
      usedResourceIds.add(best.resource.id);
      addedForZone++;

      const accessNote =
        zone.accessDifficulty === "severe"
          ? best.resource.canAccessSevere
            ? "equipped for severe flood access"
            : "staged at nearest dry perimeter"
          : "direct route accessible";

      const silentNote = zone.isSilentZone
        ? " Also performs mandatory Silent Zone verification sweep."
        : "";

      fresh.push({
        id: `REC-${zone.id}-${best.resource.id}`,
        zoneId: zone.id,
        zoneName: zone.name,
        zoneSeverity: zone.severity,
        zoneScore: zone.score,
        resourceId: best.resource.id,
        resourceName: best.resource.name,
        resourceType: best.resource.type,
        distanceKm: best.distanceKm,
        estimatedEtaMinutes: best.eta,
        confidence: Math.max(
          64,
          Math.min(96, Math.round(best.fitScore - (zone.isSilentZone ? 10 : 0)))
        ),
        rationale: `${zone.severity.toUpperCase()} priority (score ${zone.score}/100). ${best.resource.name} is ${best.distanceKm} km away (${best.resource.baseName}), capacity ${best.resource.capacity} ${best.resource.capacityUnit}, and ${accessNote}.${silentNote}`,
        status: "pending",
      });
    }
  }

  return [...fresh, ...preservedDecisions];
}
