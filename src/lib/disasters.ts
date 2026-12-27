import type {
  DisasterType,
  Report,
  ReportNeed,
  ResourceType,
  ZoneScoringFactors,
} from "@/types/rescue";

export interface DisasterQuestion {
  key: string;
  label: string;
  placeholder: string;
  type: "select" | "text" | "yesno";
  options?: string[];
}

export interface DisasterConfig {
  id: DisasterType;
  label: string;
  hindi: string;
  summary: string;
  defaultNeeds: ReportNeed[];
  preferredResources: ResourceType[];
  resourceGuidance: string;
  severityHint: string;
  scoringWeights: Record<keyof ZoneScoringFactors, number>;
  questions: DisasterQuestion[];
}

export const DISASTER_TYPES: DisasterType[] = [
  "flood",
  "earthquake",
  "cyclone",
  "landslide",
  "fire",
  "building_collapse",
  "heatwave",
  "industrial_accident",
];

export const DISASTER_CONFIGS: Record<DisasterType, DisasterConfig> = {
  flood: {
    id: "flood",
    label: "Flood",
    hindi: "बाढ़",
    summary: "Rising water, trapped households, road backflow, or submerged lanes.",
    defaultNeeds: ["boat", "evacuation", "water"],
    preferredResources: ["boat", "team", "ambulance", "supply"],
    resourceGuidance: "Rescue boats, swift-water teams, high-clearance ambulance, dry rations",
    severityHint: "Water depth and current speed",
    // Exact original PRD weights (sum = 1.00)
    scoringWeights: {
      immediateThreatToLife: 0.35,
      peopleAffected: 0.2,
      vulnerablePeople: 0.15,
      hazardSeverityAndForecast: 0.15,
      isolationAndAccess: 0.1,
      timeWithoutHelp: 0.05,
    },
    questions: [
      {
        key: "waterLevel",
        label: "How high is the water?",
        type: "select",
        placeholder: "Choose level",
        options: ["Ankle deep", "Knee deep", "Waist deep", "Chest or roof level"],
      },
      {
        key: "powerCut",
        label: "Are live wires or open drains near the water?",
        type: "yesno",
        placeholder: "",
      },
    ],
  },
  earthquake: {
    id: "earthquake",
    label: "Earthquake",
    hindi: "भूकंप",
    summary: "Tremors, structural cracks, trapped residents, or aftershock risk.",
    defaultNeeds: ["evacuation", "medical", "shelter"],
    preferredResources: ["team", "ambulance", "shelter", "supply"],
    resourceGuidance: "Urban search & rescue team, ambulances, structural inspection, temporary shelter",
    severityHint: "Structural damage and trapped people",
    scoringWeights: {
      immediateThreatToLife: 0.4,
      peopleAffected: 0.18,
      vulnerablePeople: 0.14,
      hazardSeverityAndForecast: 0.13,
      isolationAndAccess: 0.1,
      timeWithoutHelp: 0.05,
    },
    questions: [
      {
        key: "damage",
        label: "What damage do you see?",
        type: "select",
        placeholder: "Choose damage",
        options: ["Wall cracks", "Partly fallen wall/roof", "Building tilted", "Full collapse"],
      },
      {
        key: "trappedUnderDebris",
        label: "Is anyone trapped under debris?",
        type: "yesno",
        placeholder: "",
      },
    ],
  },
  cyclone: {
    id: "cyclone",
    label: "Cyclone",
    hindi: "चक्रवात",
    summary: "High winds, uprooted trees, flying debris, power cuts, or coastal surge.",
    defaultNeeds: ["shelter", "power", "evacuation"],
    preferredResources: ["team", "shelter", "supply", "ambulance"],
    resourceGuidance: "Storm clearance crew, reinforced shelter, power backup kits, medical team",
    severityHint: "Wind damage and exposed shelter",
    scoringWeights: {
      immediateThreatToLife: 0.34,
      peopleAffected: 0.2,
      vulnerablePeople: 0.15,
      hazardSeverityAndForecast: 0.16,
      isolationAndAccess: 0.1,
      timeWithoutHelp: 0.05,
    },
    questions: [
      {
        key: "windImpact",
        label: "Main danger right now?",
        type: "select",
        placeholder: "Choose impact",
        options: ["Roof blown off", "Trees/poles blocking road", "Flooding with wind", "Power & telecom out"],
      },
      {
        key: "safeRoof",
        label: "Do people have a concrete shelter nearby?",
        type: "yesno",
        placeholder: "",
      },
    ],
  },
  landslide: {
    id: "landslide",
    label: "Landslide",
    hindi: "भूस्खलन",
    summary: "Slope failure, mud or boulder slide, buried roads, or cut-off villages.",
    defaultNeeds: ["evacuation", "medical", "food"],
    preferredResources: ["team", "ambulance", "supply", "shelter"],
    resourceGuidance: "Earth-clearing crew, rescue team, medical unit, air/foot supply drop",
    severityHint: "Road blockage and active slope movement",
    scoringWeights: {
      immediateThreatToLife: 0.34,
      peopleAffected: 0.16,
      vulnerablePeople: 0.12,
      hazardSeverityAndForecast: 0.15,
      isolationAndAccess: 0.18,
      timeWithoutHelp: 0.05,
    },
    questions: [
      {
        key: "roadBlocked",
        label: "Are all road exits blocked by mud or rocks?",
        type: "yesno",
        placeholder: "",
      },
      {
        key: "slopeMoving",
        label: "Is soil or stone still falling?",
        type: "yesno",
        placeholder: "",
      },
    ],
  },
  fire: {
    id: "fire",
    label: "Fire",
    hindi: "आग",
    summary: "Active flames, dense smoke, electrical fire, or trapped occupants.",
    defaultNeeds: ["evacuation", "medical", "water"],
    preferredResources: ["team", "ambulance", "supply"],
    resourceGuidance: "Fire tender, foam/water tanker, burn-care ambulance, evacuation support",
    severityHint: "Flame spread and smoke trap risk",
    scoringWeights: {
      immediateThreatToLife: 0.45,
      peopleAffected: 0.17,
      vulnerablePeople: 0.13,
      hazardSeverityAndForecast: 0.13,
      isolationAndAccess: 0.07,
      timeWithoutHelp: 0.05,
    },
    questions: [
      {
        key: "fireScale",
        label: "How big is the fire?",
        type: "select",
        placeholder: "Choose size",
        options: ["One room or shop", "One building", "Spreading to nearby buildings", "Fuel/gas involved"],
      },
      {
        key: "smokeTrapped",
        label: "Is anyone trapped by smoke inside?",
        type: "yesno",
        placeholder: "",
      },
    ],
  },
  building_collapse: {
    id: "building_collapse",
    label: "Building collapse",
    hindi: "इमारत गिरना",
    summary: "Partial or complete structural failure with suspected trapped persons.",
    defaultNeeds: ["evacuation", "medical", "power"],
    preferredResources: ["team", "ambulance", "shelter", "supply"],
    resourceGuidance: "Heavy rescue team, lighting/cutting gear, trauma ambulance, structural engineers",
    severityHint: "Floors affected and survivors trapped",
    scoringWeights: {
      immediateThreatToLife: 0.45,
      peopleAffected: 0.16,
      vulnerablePeople: 0.14,
      hazardSeverityAndForecast: 0.1,
      isolationAndAccess: 0.09,
      timeWithoutHelp: 0.06,
    },
    questions: [
      {
        key: "floors",
        label: "Type of structure?",
        type: "select",
        placeholder: "Choose type",
        options: ["Single-storey house", "Multi-storey building", "Bridge / wall", "Under-construction site"],
      },
      {
        key: "voicesHeard",
        label: "Are voices or knocks heard under the rubble?",
        type: "yesno",
        placeholder: "",
      },
    ],
  },
  heatwave: {
    id: "heatwave",
    label: "Heatwave",
    hindi: "लू / गर्मी",
    summary: "Extreme heat stress, heatstroke cases, water shortage, or power failure.",
    defaultNeeds: ["water", "medical", "power", "shelter"],
    preferredResources: ["ambulance", "supply", "shelter", "team"],
    resourceGuidance: "Cooling shelter, ORS & water tankers, mobile medical unit, power backup",
    severityHint: "Heatstroke risk and vulnerable exposure",
    scoringWeights: {
      immediateThreatToLife: 0.28,
      peopleAffected: 0.22,
      vulnerablePeople: 0.25,
      hazardSeverityAndForecast: 0.14,
      isolationAndAccess: 0.05,
      timeWithoutHelp: 0.06,
    },
    questions: [
      {
        key: "heatSymptoms",
        label: "Is anyone dizzy, fainting, or having heatstroke?",
        type: "yesno",
        placeholder: "",
      },
      {
        key: "coolingWater",
        label: "Is safe drinking water available nearby?",
        type: "yesno",
        placeholder: "",
      },
    ],
  },
  industrial_accident: {
    id: "industrial_accident",
    label: "Industrial accident",
    hindi: "औद्योगिक दुर्घटना",
    summary: "Chemical leak, toxic fumes, boiler blast, or hazardous material spill.",
    defaultNeeds: ["medical", "evacuation", "water"],
    preferredResources: ["team", "ambulance", "shelter", "supply"],
    resourceGuidance: "Hazmat response team, decontamination, upwind evacuation, trauma ambulance",
    severityHint: "Toxic exposure radius and ignition hazard",
    scoringWeights: {
      immediateThreatToLife: 0.44,
      peopleAffected: 0.18,
      vulnerablePeople: 0.12,
      hazardSeverityAndForecast: 0.14,
      isolationAndAccess: 0.07,
      timeWithoutHelp: 0.05,
    },
    questions: [
      {
        key: "hazardKind",
        label: "What happened?",
        type: "select",
        placeholder: "Choose type",
        options: ["Gas / chemical leak", "Explosion or blast", "Toxic smoke", "Chemical spill"],
      },
      {
        key: "breathingIssues",
        label: "Are people coughing, dizzy, or struggling to breathe?",
        type: "yesno",
        placeholder: "",
      },
    ],
  },
};

export function getDisasterLabel(type?: DisasterType): string {
  return DISASTER_CONFIGS[type ?? "flood"]?.label ?? "Flood";
}

/** Pick the dominant active disaster type in a zone (defaults to flood) */
export function getDominantDisasterType(
  reports: Report[],
  fallback: DisasterType = "flood"
): DisasterType {
  if (reports.length === 0) return fallback;
  const counts = new Map<DisasterType, number>();
  for (const r of reports) {
    const dt = r.disasterType ?? "flood";
    counts.set(dt, (counts.get(dt) ?? 0) + (r.immediateLifeThreat ? 2 : 1));
  }
  let best = fallback;
  let bestCount = -1;
  counts.forEach((count, dt) => {
    if (count > bestCount) {
      bestCount = count;
      best = dt;
    }
  });
  return best;
}

export function getDisasterScoringWeights(
  type?: DisasterType
): Record<keyof ZoneScoringFactors, number> {
  return DISASTER_CONFIGS[type ?? "flood"].scoringWeights;
}
