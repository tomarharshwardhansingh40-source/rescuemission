import { haversineDistanceKm } from "@/lib/allocation";
import { SEMANTIC_COLORS } from "@/lib/color-tokens";
import type { Resource, ResourceType, SeverityLevel, Zone } from "@/types/rescue";

/**
 * Priority styling strictly follows DESIGN.md (better-colors semantic tokens).
 * Always communicate priority with text as well as colour.
 */
export const PRIORITY_META: Record<
  SeverityLevel,
  { label: string; badgeClass: string; barHex: string; textHex: string; onSolidHex: string }
> = {
  critical: {
    label: "Critical",
    badgeClass: "border-critical-border bg-critical-solid text-white",
    barHex: SEMANTIC_COLORS.criticalSolid,
    textHex: SEMANTIC_COLORS.criticalSolid,
    onSolidHex: SEMANTIC_COLORS.textOnCritical,
  },
  high: {
    label: "High",
    badgeClass: "border-high-border bg-high-solid text-high-text",
    barHex: SEMANTIC_COLORS.highSolid,
    textHex: SEMANTIC_COLORS.textOnHigh,
    onSolidHex: SEMANTIC_COLORS.textOnHigh,
  },
  moderate: {
    label: "Moderate",
    badgeClass: "border-moderate-border bg-moderate-solid text-moderate-text",
    barHex: SEMANTIC_COLORS.moderateSolid,
    textHex: SEMANTIC_COLORS.textOnModerate,
    onSolidHex: SEMANTIC_COLORS.textOnModerate,
  },
  low: {
    label: "Low",
    badgeClass: "border-low-border bg-low-solid text-low-text",
    barHex: SEMANTIC_COLORS.lowSolid,
    textHex: SEMANTIC_COLORS.textOnLow,
    onSolidHex: SEMANTIC_COLORS.textOnLow,
  },
};

export interface SuggestedUnit {
  resource: Resource;
  distanceKm: number;
  etaMinutes: number;
}

export function shortZoneLabel(zoneId: string): string {
  const num = Number(zoneId.replace(/^Z-0?/, ""));
  return Number.isFinite(num) ? `Zone ${num}` : zoneId;
}

export function summarizeDispatchLabel(zone: Zone, picks: SuggestedUnit[]): string {
  const target = shortZoneLabel(zone.id);
  if (picks.length === 0) return `Send units to ${target}`;
  const types = Array.from(new Set(picks.map((p) => p.resource.type)));
  if (types.length === 1) {
    const noun =
      types[0] === "boat"
        ? picks.length > 1
          ? "boats"
          : "boat"
        : types[0] === "team"
        ? picks.length > 1
          ? "teams"
          : "team"
        : types[0] === "ambulance"
        ? picks.length > 1
          ? "ambulances"
          : "ambulance"
        : types[0] === "supply"
        ? "supplies"
        : "shelter";
    return `Send ${noun} to ${target}`;
  }
  const hasBoat = types.includes("boat");
  const hasTeam = types.includes("team");
  if (hasBoat && hasTeam && picks.length === 2) {
    return `Send boat and team to ${target}`;
  }
  return `Send ${picks.length} units to ${target}`;
}

export function pickAvailableUnitsForZone(
  zone: Zone,
  resources: Resource[]
): SuggestedUnit[] {
  const free = resources.filter((r) => r.status === "available");
  const targetTypes: ResourceType[] =
    zone.severity === "critical" || zone.accessDifficulty === "severe"
      ? ["boat", "team", "ambulance"]
      : zone.severity === "high"
      ? ["team", "supply", "ambulance"]
      : ["supply", "team"];

  const picks: SuggestedUnit[] = [];
  const pickedIds = new Set<string>();

  for (const type of targetTypes) {
    const candidates = free
      .filter((r) => r.type === type && !pickedIds.has(r.id))
      .map((r) => {
        const distanceKm = haversineDistanceKm(r.location, zone.center);
        const speedKmh = r.type === "boat" ? 18 : r.type === "ambulance" ? 28 : 24;
        const etaMinutes = Math.max(
          6,
          Math.round(
            (distanceKm / speedKmh) * 60 + (zone.accessDifficulty === "severe" ? 6 : 2)
          )
        );
        const accessPenalty =
          zone.accessDifficulty === "severe" && !r.canAccessSevere ? 40 : 0;
        return {
          resource: r,
          distanceKm,
          etaMinutes,
          fit: 100 - distanceKm * 6 - accessPenalty,
        };
      })
      .sort((a, b) => b.fit - a.fit);

    if (candidates.length > 0) {
      const best = candidates[0];
      pickedIds.add(best.resource.id);
      picks.push({
        resource: best.resource,
        distanceKm: best.distanceKm,
        etaMinutes: best.etaMinutes,
      });
    }
  }

  return picks;
}

export function buildZoneSummary(zone: Zone): string {
  const accessPhrase =
    zone.accessDifficulty === "severe"
      ? "road access is severely restricted"
      : zone.accessDifficulty === "moderate"
      ? "road access is partially restricted"
      : "main road access remains open";
  const trendPhrase =
    zone.forecastTrend === "rising"
      ? `with rising rainfall (${zone.rainfallMmPerHr} mm/h)`
      : zone.forecastTrend === "steady"
      ? `with steady rainfall (${zone.rainfallMmPerHr} mm/h)`
      : `with receding rainfall (${zone.rainfallMmPerHr} mm/h)`;
  const silentPhrase = zone.isSilentZone
    ? " Incoming data is sparse, so a verification patrol is required before priority can change."
    : "";
  const threatPhrase = zone.hasConfirmedLifeThreat
    ? " A verified life-threatening report keeps this zone at Critical priority."
    : "";

  return `${zone.name} (${zone.wardRange}) currently reports ${zone.estimatedPeopleAffected} people at risk (${zone.estimatedVulnerable} vulnerable) ${trendPhrase}; ${accessPhrase}.${threatPhrase}${silentPhrase}`;
}
