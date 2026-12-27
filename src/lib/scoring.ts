import {
  getDisasterLabel,
  getDisasterScoringWeights,
  getDominantDisasterType,
} from "@/lib/disasters";
import type {
  Report,
  SeverityLevel,
  Zone,
  ZoneScoreBreakdown,
  ZoneScoringFactors,
} from "@/types/rescue";

/**
 * Transparent rule-based zone scoring weights matching PRD v0.1:
 * - Immediate threat to life: 35%
 * - Number of people affected: 20%
 * - Vulnerable people (children, elderly, disabled, patients): 15%
 * - Hazard severity and forecast: 15%
 * - Isolation and access difficulty: 10%
 * - Time without help: 5%
 */
export const SCORING_WEIGHTS: Record<keyof ZoneScoringFactors, number> = {
  immediateThreatToLife: 0.35,
  peopleAffected: 0.2,
  vulnerablePeople: 0.15,
  hazardSeverityAndForecast: 0.15,
  isolationAndAccess: 0.1,
  timeWithoutHelp: 0.05,
};

export const FACTOR_LABELS: Record<keyof ZoneScoringFactors, string> = {
  immediateThreatToLife: "Immediate threat to life",
  peopleAffected: "People affected",
  vulnerablePeople: "Vulnerable population",
  hazardSeverityAndForecast: "Hazard severity & forecast",
  isolationAndAccess: "Isolation & access difficulty",
  timeWithoutHelp: "Time without help",
};

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function scoreToSeverity(score: number): SeverityLevel {
  if (score >= 75) return "critical";
  if (score >= 55) return "high";
  if (score >= 35) return "moderate";
  return "low";
}

export function calculateZoneScore(
  zone: Omit<
    Zone,
    | "score"
    | "severity"
    | "scoreBreakdown"
    | "activeReportCount"
    | "verifiedReportCount"
    | "estimatedPeopleAffected"
    | "estimatedVulnerable"
    | "hasConfirmedLifeThreat"
  >,
  reports: Report[]
): {
  score: number;
  severity: SeverityLevel;
  scoreBreakdown: ZoneScoreBreakdown;
  activeReportCount: number;
  verifiedReportCount: number;
  estimatedPeopleAffected: number;
  estimatedVulnerable: number;
  hasConfirmedLifeThreat: boolean;
} {
  // Exclude reports that were already merged into another primary report
  const activeReports = reports.filter(
    (r) => r.zoneId === zone.id && r.status !== "merged" && r.status !== "duplicate"
  );
  const verifiedReports = activeReports.filter((r) => r.status === "verified");

  const estimatedPeopleAffected = activeReports.reduce(
    (sum, r) => sum + r.peopleAffected,
    0
  );
  const estimatedVulnerable = activeReports.reduce(
    (sum, r) => sum + r.vulnerableCount,
    0
  );

  const confirmedLifeThreatReports = verifiedReports.filter(
    (r) => r.immediateLifeThreat
  );
  const unverifiedLifeThreatReports = activeReports.filter(
    (r) => r.immediateLifeThreat && r.status === "unverified"
  );
  const hasConfirmedLifeThreat = confirmedLifeThreatReports.length > 0;

  const maxWaterDepth = activeReports.reduce(
    (max, r) => Math.max(max, r.waterDepthCm),
    0
  );

  // Factor 1: Immediate threat to life (35%)
  let immediateThreatRaw = 10;
  if (hasConfirmedLifeThreat) {
    immediateThreatRaw = 95 + Math.min(5, confirmedLifeThreatReports.length * 2);
  } else if (unverifiedLifeThreatReports.length > 0) {
    immediateThreatRaw = 74 + Math.min(14, unverifiedLifeThreatReports.length * 6);
  } else if (maxWaterDepth >= 120) {
    immediateThreatRaw = 72;
  } else if (maxWaterDepth >= 70) {
    immediateThreatRaw = 48;
  } else if (zone.isSilentZone && zone.hazardSeverity >= 70) {
    // Low confidence in a hazard corridor triggers verification and never lowers priority by itself
    immediateThreatRaw = 65;
  } else {
    immediateThreatRaw = Math.max(15, zone.hazardSeverity * 0.45);
  }

  // Factor 2: People affected (20%) - scale relative to 250 active reported evacuees
  const peopleBase =
    zone.isSilentZone && activeReports.length <= 2
      ? Math.max(estimatedPeopleAffected, zone.populationAtRisk * 0.25)
      : estimatedPeopleAffected;
  const peopleAffectedRaw = clamp((peopleBase / 240) * 100);

  // Factor 3: Vulnerable people (15%) - scale relative to 65 vulnerable people
  const vulnerableBase =
    zone.isSilentZone && activeReports.length <= 2
      ? Math.max(estimatedVulnerable, zone.populationAtRisk * 0.08)
      : estimatedVulnerable;
  const vulnerableRaw = clamp((vulnerableBase / 65) * 100);

  // Factor 4: Hazard severity & forecast (15%)
  const trendBonus =
    zone.forecastTrend === "rising"
      ? 14
      : zone.forecastTrend === "steady"
      ? 4
      : -10;
  const hazardRaw = clamp(zone.hazardSeverity + trendBonus);

  // Factor 5: Isolation & access difficulty (10%)
  const isolationRaw = clamp(zone.accessScore);

  // Factor 6: Time without help (5%) - scale relative to 180 minutes
  const timeRaw = clamp((zone.minutesWithoutHelp / 180) * 100);

  const factors: ZoneScoringFactors = {
    immediateThreatToLife: clamp(immediateThreatRaw),
    peopleAffected: peopleAffectedRaw,
    vulnerablePeople: vulnerableRaw,
    hazardSeverityAndForecast: hazardRaw,
    isolationAndAccess: isolationRaw,
    timeWithoutHelp: timeRaw,
  };

  const dominantDisaster = getDominantDisasterType(
    activeReports,
    zone.disasterType ?? "flood"
  );
  const weights = getDisasterScoringWeights(dominantDisaster);

  const weightedContributions: ZoneScoringFactors = {
    immediateThreatToLife: +(
      factors.immediateThreatToLife * weights.immediateThreatToLife
    ).toFixed(1),
    peopleAffected: +(
      factors.peopleAffected * weights.peopleAffected
    ).toFixed(1),
    vulnerablePeople: +(
      factors.vulnerablePeople * weights.vulnerablePeople
    ).toFixed(1),
    hazardSeverityAndForecast: +(
      factors.hazardSeverityAndForecast *
      weights.hazardSeverityAndForecast
    ).toFixed(1),
    isolationAndAccess: +(
      factors.isolationAndAccess * weights.isolationAndAccess
    ).toFixed(1),
    timeWithoutHelp: +(
      factors.timeWithoutHelp * weights.timeWithoutHelp
    ).toFixed(1),
  };

  const rawTotal = clamp(
    Object.values(weightedContributions).reduce((acc, v) => acc + v, 0)
  );

  let level = scoreToSeverity(rawTotal);
  let totalScore = rawTotal;
  let overrideApplied = false;
  let overrideReason: string | undefined;

  // PRD rule: A confirmed life-threatening report marks a zone critical regardless of total score
  if (hasConfirmedLifeThreat && level !== "critical") {
    level = "critical";
    totalScore = Math.max(totalScore, 80);
    overrideApplied = true;
    overrideReason = `Confirmed life-threatening report (${confirmedLifeThreatReports.length}) escalated zone to Critical per policy.`;
  }

  // Manual officer override if set
  if (zone.manualOverrideLevel) {
    level = zone.manualOverrideLevel;
    overrideApplied = true;
    overrideReason = zone.manualOverrideReason
      ? `Officer override: ${zone.manualOverrideReason}`
      : `Manual officer priority override to ${zone.manualOverrideLevel.toUpperCase()}.`;
  }

  const reasons: string[] = [];
  if (dominantDisaster !== "flood") {
    reasons.push(
      `Using ${getDisasterLabel(dominantDisaster)} priority weights (${Math.round(
        weights.immediateThreatToLife * 100
      )}% threat, ${Math.round(weights.vulnerablePeople * 100)}% vulnerable, ${Math.round(
        weights.isolationAndAccess * 100
      )}% access)`
    );
  }
  if (hasConfirmedLifeThreat) {
    reasons.push(
      `${confirmedLifeThreatReports.length} verified life-threatening SOS report${
        confirmedLifeThreatReports.length > 1 ? "s" : ""
      }`
    );
  } else if (unverifiedLifeThreatReports.length > 0) {
    reasons.push(
      `${unverifiedLifeThreatReports.length} unverified life-threat report awaiting field check`
    );
  }
  if (zone.isSilentZone) {
    reasons.push(
      `Silent zone in high-hazard corridor — low data triggers verification patrol, never downgrades score`
    );
  }
  if (maxWaterDepth >= 100) {
    reasons.push(`Reported water depth up to ${(maxWaterDepth / 100).toFixed(1)} m`);
  }
  if (estimatedVulnerable >= 15) {
    reasons.push(
      `${estimatedVulnerable} vulnerable residents (elderly, children, patients) reported`
    );
  }
  if (zone.forecastTrend === "rising") {
    reasons.push(`Rainfall ${zone.rainfallMmPerHr} mm/hr with rising water forecast`);
  }
  if (zone.accessDifficulty === "severe") {
    reasons.push(`Severe road access difficulty — requires boat or high-clearance entry`);
  }
  if (zone.minutesWithoutHelp >= 90) {
    reasons.push(`Over ${zone.minutesWithoutHelp} mins since last rescue contact`);
  }
  if (reasons.length === 0) {
    if (zone.accessDifficulty === "moderate") {
      reasons.push(
        `Moderate waterlogging with ${zone.rainfallMmPerHr} mm/hr rain and partial road access constraints`
      );
    } else if (estimatedPeopleAffected > 0) {
      reasons.push(
        `${estimatedPeopleAffected} affected across localized pooling with clear main road access`
      );
    } else {
      reasons.push("Steady runoff with manageable drainage and clear road access.");
    }
  }

  return {
    score: totalScore,
    severity: level,
    scoreBreakdown: {
      totalScore,
      level,
      overrideApplied,
      overrideReason,
      factors,
      weightedContributions,
      reasons,
    },
    activeReportCount: activeReports.length,
    verifiedReportCount: verifiedReports.length,
    estimatedPeopleAffected,
    estimatedVulnerable,
    hasConfirmedLifeThreat,
  };
}

export function recomputeAllZones(zones: Zone[], reports: Report[]): Zone[] {
  return zones
    .map((zone) => {
      const computed = calculateZoneScore(zone, reports);
      return {
        ...zone,
        ...computed,
      };
    })
    .sort((a, b) => {
      const order: Record<SeverityLevel, number> = {
        critical: 4,
        high: 3,
        moderate: 2,
        low: 1,
      };
      if (order[b.severity] !== order[a.severity]) {
        return order[b.severity] - order[a.severity];
      }
      return b.score - a.score;
    });
}
