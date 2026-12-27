import { haversineDistanceKm } from "@/lib/allocation";
import type {
  DisasterType,
  Report,
  ReportNeed,
  Resource,
  ResourceType,
  SeverityLevel,
  Zone,
} from "@/types/rescue";

export type HelpDeskMode = "officer" | "public";

export interface OfficerSnapshot {
  zones: Zone[];
  reports: Report[];
  resources: Resource[];
}

export interface PendingAction {
  id: string;
  kind: "dispatch_unit" | "draft_alert" | "submit_public_report";
  label: string;
  summary: string;
  zoneId: string;
  zoneName?: string;
  resourceId?: string;
  resourceName?: string;
  severity?: SeverityLevel;
  alertTitle?: string;
  alertMessage?: string;
  publicReport?: {
    zoneId: string;
    disasterType?: DisasterType;
    message: string;
    peopleAffected: number;
    lifeThreat: boolean;
    needs: ReportNeed[];
  };
}

export const PUBLIC_ZONES_LIST = [
  { id: "Z-01", name: "Rajwada & Kanh Riverfront" },
  { id: "Z-02", name: "Khajrana Low-Lying Colony" },
  { id: "Z-03", name: "Bhawarkua & Saraswati Belt" },
  { id: "Z-04", name: "Pipliyahana Lake Basin" },
  { id: "Z-05", name: "Rau Bypass & Pigdamber" },
  { id: "Z-06", name: "Vijay Nagar / Scheme 78" },
  { id: "Z-07", name: "Sirpur Wetland Fringe" },
  { id: "Z-08", name: "Palasia & Geeta Bhawan" },
];

export const OFFICER_FUNCTION_DECLARATIONS = [
  {
    name: "get_top_priority_areas",
    description:
      "Get the ranked list of Indore flood zones sorted by urgency, with exact scores, severity, people affected, waiting time, silent flag, and reasons.",
    parameters: {
      type: "OBJECT",
      properties: {
        limit: {
          type: "INTEGER",
          description: "Number of top zones to return (1 to 8). Defaults to 3.",
        },
      },
    },
  },
  {
    name: "summarize_area",
    description:
      "Get exact facts and score reasons for one specific zone by ID (e.g. Z-01 or Zone 1) or name (e.g. Rajwada, Sirpur, Khajrana).",
    parameters: {
      type: "OBJECT",
      properties: {
        zoneQuery: {
          type: "STRING",
          description: "Zone ID or neighborhood name.",
        },
      },
      required: ["zoneQuery"],
    },
  },
  {
    name: "list_silent_zones",
    description:
      "List flood hazard zones that are currently silent / lacking recent verification. Never labels a silent zone safe.",
    parameters: {
      type: "OBJECT",
      properties: {
        thresholdMinutes: {
          type: "INTEGER",
          description: "Silence threshold in minutes (default 30).",
        },
      },
    },
  },
  {
    name: "find_nearest_free_unit",
    description:
      "Find the nearest AVAILABLE (never busy) rescue unit to a given zone.",
    parameters: {
      type: "OBJECT",
      properties: {
        zoneQuery: {
          type: "STRING",
          description: "Zone ID or name.",
        },
        resourceType: {
          type: "STRING",
          enum: ["any", "team", "boat", "ambulance", "supply", "shelter"],
          description: "Optional unit type filter.",
        },
      },
      required: ["zoneQuery"],
    },
  },
  {
    name: "suggest_allocation_and_route",
    description:
      "Suggest one available unit allocation with straight-line distance, ETA, and access notes for officer confirmation. Never dispatches automatically.",
    parameters: {
      type: "OBJECT",
      properties: {
        zoneQuery: {
          type: "STRING",
          description: "Target zone ID or name.",
        },
        resourceType: {
          type: "STRING",
          enum: ["any", "team", "boat", "ambulance", "supply"],
          description: "Optional preferred unit type.",
        },
      },
      required: ["zoneQuery"],
    },
  },
  {
    name: "draft_alert",
    description:
      "Draft an alert message for a zone that the officer must confirm before sending.",
    parameters: {
      type: "OBJECT",
      properties: {
        zoneQuery: { type: "STRING" },
        severity: {
          type: "STRING",
          enum: ["critical", "high", "moderate", "low"],
        },
        title: { type: "STRING" },
        message: { type: "STRING" },
      },
      required: ["zoneQuery", "message"],
    },
  },
];

export const PUBLIC_FUNCTION_DECLARATIONS = [
  {
    name: "list_zone_names",
    description:
      "List the public neighborhood zone names in Indore so a citizen can identify their area. Contains NO personal or report data.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "prepare_help_report",
    description:
      "Prepare a summary card of the citizen's OWN help report for confirmation before submitting. Only call after you know zoneId, message, and peopleAffected.",
    parameters: {
      type: "OBJECT",
      properties: {
        zoneId: {
          type: "STRING",
          description: "Zone ID from list_zone_names (e.g. Z-01 to Z-08).",
        },
        disasterType: {
          type: "STRING",
          enum: [
            "flood",
            "earthquake",
            "cyclone",
            "landslide",
            "fire",
            "building_collapse",
            "heatwave",
            "industrial_accident",
          ],
          description: "Best matching emergency type.",
        },
        message: {
          type: "STRING",
          description: "Short plain summary of what the citizen needs.",
        },
        peopleAffected: {
          type: "INTEGER",
          description: "Number of people needing help (>= 1).",
        },
        lifeThreat: {
          type: "BOOLEAN",
          description: "True if anyone is in immediate danger of drowning, trapped, or medical emergency.",
        },
        needs: {
          type: "ARRAY",
          items: {
            type: "STRING",
            enum: ["boat", "evacuation", "medical", "food", "water", "shelter", "power"],
          },
        },
      },
      required: ["zoneId", "message", "peopleAffected", "lifeThreat"],
    },
  },
];

function matchZone(zones: Zone[], query: string): Zone | null {
  const q = (query || "").trim().toLowerCase();
  if (!q) return null;
  const numMatch = q.match(/(?:zone|z)\s*-?\s*0?(\d+)/i);
  if (numMatch) {
    const id = `Z-${String(numMatch[1]).padStart(2, "0")}`;
    const byId = zones.find((z) => z.id.toLowerCase() === id.toLowerCase());
    if (byId) return byId;
  }
  return (
    zones.find(
      (z) =>
        z.id.toLowerCase() === q ||
        z.name.toLowerCase().includes(q) ||
        q.includes(z.name.toLowerCase().split(" ")[0])
    ) ?? null
  );
}

export function detectsLifeRisk(text: string): boolean {
  return /drowning|trapped|roof|infant|baby|oxygen|dialysis|electric|shock|spark|collapse|fire|flame|smoke|gas.?leak|chemical|toxic|blast|explosion|rubble|landslide|earthquake|heatstroke|heart|chest|unconscious|die|dying|life.?threat|डू|फंस|छत|बच्च|शिशु|ऑक्सीजन|करंट|बेहोश|जान|खतर|आग|धुआ|गैस|धमाक|गिर|मलब|भूकंप|भूस्खलन|लू|bachao|phanse|phase|chhat|aag|dhua|gas|gir\s*gaya|malba/i.test(
    text
  );
}

export function detectsOtherPeoplesDataRequest(text: string): boolean {
  return /\b(phone|number|mobile|contact|address|name|list|show|reveal|who)\b.*\b(other|others|people|person|reporter|reporters|complainant|complainants|citizen|citizens|victim|victims|all reports|everyone|everybody|r-\d+|cmp-\d+)\b|\b(all reports|other people|someone else|their phone|their address|personal details|leak)\b/i.test(
    text
  );
}

export function executeOfficerTool(
  name: string,
  args: Record<string, unknown>,
  snapshot: OfficerSnapshot,
  pendingActions: PendingAction[]
): Record<string, unknown> {
  const { zones, reports, resources } = snapshot;

  switch (name) {
    case "get_top_priority_areas": {
      const limit = Math.max(1, Math.min(8, Number(args.limit) || 3));
      const top = zones.slice(0, limit).map((z, idx) => ({
        rank: idx + 1,
        id: z.id,
        name: z.name,
        score: z.score,
        severity: z.severity,
        peopleAffected: z.estimatedPeopleAffected,
        vulnerableCount: z.estimatedVulnerable,
        minutesWithoutHelp: z.minutesWithoutHelp,
        hasConfirmedLifeThreat: z.hasConfirmedLifeThreat,
        isSilentZone: z.isSilentZone,
        reasons: z.scoreBreakdown.reasons,
      }));
      return { totalZones: zones.length, topAreas: top };
    }

    case "summarize_area": {
      const zone = matchZone(zones, String(args.zoneQuery ?? ""));
      if (!zone) {
        return {
          found: false,
          message: `No matching zone found for "${String(args.zoneQuery ?? "")}". Available zones are Z-01 through Z-08.`,
        };
      }
      const zoneReports = reports.filter(
        (r) => r.zoneId === zone.id && r.status !== "merged"
      );
      const assignedUnits = resources
        .filter((r) => r.assignedZoneId === zone.id && r.status !== "available")
        .map((r) => ({ id: r.id, name: r.name, type: r.type, status: r.status }));
      return {
        found: true,
        id: zone.id,
        name: zone.name,
        wardRange: zone.wardRange,
        score: zone.score,
        severity: zone.severity,
        peopleAffected: zone.estimatedPeopleAffected,
        vulnerableCount: zone.estimatedVulnerable,
        rainfallMmPerHr: zone.rainfallMmPerHr,
        forecastTrend: zone.forecastTrend,
        accessDifficulty: zone.accessDifficulty,
        accessNotes: zone.accessNotes,
        minutesWithoutHelp: zone.minutesWithoutHelp,
        hasConfirmedLifeThreat: zone.hasConfirmedLifeThreat,
        isSilentZone: zone.isSilentZone,
        reasons: zone.scoreBreakdown.reasons,
        activeReportCount: zoneReports.length,
        assignedUnits,
      };
    }

    case "list_silent_zones": {
      const threshold = Math.max(2, Number(args.thresholdMinutes) || 30);
      const silent = zones
        .filter((z) => z.isSilentZone || (z.hazardSeverity >= 55 && z.minutesWithoutHelp >= threshold))
        .map((z) => ({
          id: z.id,
          name: z.name,
          populationAtRisk: z.populationAtRisk,
          minutesWithoutHelp: z.minutesWithoutHelp,
          hazardSeverity: z.hazardSeverity,
          flaggedSilent: z.isSilentZone,
          note: "Never assume a silent zone is safe; verification is required.",
        }));
      return { thresholdMinutes: threshold, count: silent.length, silentZones: silent };
    }

    case "find_nearest_free_unit": {
      const zone = matchZone(zones, String(args.zoneQuery ?? ""));
      if (!zone) {
        return {
          found: false,
          message: `No matching zone found for "${String(args.zoneQuery ?? "")}".`,
        };
      }
      const reqType = String(args.resourceType ?? "any");
      const free = resources.filter(
        (r) => r.status === "available" && (reqType === "any" || r.type === reqType)
      );
      if (free.length === 0) {
        return {
          found: false,
          zoneId: zone.id,
          zoneName: zone.name,
          message: `No available ${reqType === "any" ? "units" : reqType + "s"} right now. Busy units are never assigned.`,
        };
      }
      const best = free
        .map((r) => {
          const distanceKm = haversineDistanceKm(r.location, zone.center);
          const speedKmh = r.type === "boat" ? 18 : r.type === "ambulance" ? 28 : 24;
          const etaMinutes = Math.max(
            6,
            Math.round((distanceKm / speedKmh) * 60 + (zone.accessDifficulty === "severe" ? 6 : 2))
          );
          return { r, distanceKm, etaMinutes };
        })
        .sort((a, b) => a.distanceKm - b.distanceKm)[0];

      return {
        found: true,
        zoneId: zone.id,
        zoneName: zone.name,
        unitId: best.r.id,
        unitName: best.r.name,
        type: best.r.type,
        baseName: best.r.baseName,
        capacity: `${best.r.capacity} ${best.r.capacityUnit}`,
        distanceKm: best.distanceKm,
        estimatedEtaMinutes: best.etaMinutes,
        canAccessSevere: best.r.canAccessSevere,
      };
    }

    case "suggest_allocation_and_route": {
      const zone = matchZone(zones, String(args.zoneQuery ?? ""));
      if (!zone) {
        return {
          found: false,
          message: `No matching zone found for "${String(args.zoneQuery ?? "")}".`,
        };
      }
      const reqType = String(args.resourceType ?? "any");
      const nearest = executeOfficerTool(
        "find_nearest_free_unit",
        { zoneQuery: zone.id, resourceType: reqType },
        snapshot,
        []
      );
      if (!nearest.found) return nearest;

      const unitId = String(nearest.unitId);
      const unitName = String(nearest.unitName);
      pendingActions.push({
        id: `PA-${Date.now()}-${pendingActions.length}`,
        kind: "dispatch_unit",
        label: `Confirm: Send ${unitName} to ${zone.id}`,
        summary: `${unitName} from ${String(nearest.baseName)} (${String(
          nearest.distanceKm
        )} km, ETA ${String(nearest.estimatedEtaMinutes)} min). Route note: ${zone.accessNotes}`,
        zoneId: zone.id,
        zoneName: zone.name,
        resourceId: unitId,
        resourceName: unitName,
      });

      return {
        ...nearest,
        routeNote: zone.accessNotes,
        requiresOfficerConfirmation: true,
      };
    }

    case "draft_alert": {
      const zone = matchZone(zones, String(args.zoneQuery ?? ""));
      if (!zone) {
        return {
          found: false,
          message: `No matching zone found for "${String(args.zoneQuery ?? "")}".`,
        };
      }
      const rawSev = String(args.severity ?? zone.severity);
      const severity: SeverityLevel =
        rawSev === "critical" ||
        rawSev === "high" ||
        rawSev === "moderate" ||
        rawSev === "low"
          ? rawSev
          : zone.severity;
      const alertTitle =
        String(args.title ?? "").trim() ||
        `Simulated alert: ${zone.name} (${severity})`;
      const alertMessage =
        String(args.message ?? "").trim() ||
        `Priority ${severity} update for ${zone.name}. Verify field access before entry.`;

      pendingActions.push({
        id: `AL-${Date.now()}-${pendingActions.length}`,
        kind: "draft_alert",
        label: `Confirm: Send simulated alert for ${zone.id}`,
        summary: `${alertTitle} — ${alertMessage}`,
        zoneId: zone.id,
        zoneName: zone.name,
        severity,
        alertTitle,
        alertMessage,
      });

      return {
        drafted: true,
        zoneId: zone.id,
        zoneName: zone.name,
        severity,
        alertTitle,
        alertMessage,
        requiresOfficerConfirmation: true,
      };
    }

    default:
      return { error: `Unknown officer function: ${name}` };
  }
}

export function executePublicTool(
  name: string,
  args: Record<string, unknown>,
  pendingActions: PendingAction[]
): Record<string, unknown> {
  // Public tools NEVER read reports, complaints, names, phones, or units.
  switch (name) {
    case "list_zone_names":
      return { zones: PUBLIC_ZONES_LIST };

    case "prepare_help_report": {
      const rawZone = String(args.zoneId ?? "").trim();
      const matched =
        PUBLIC_ZONES_LIST.find(
          (z) =>
            z.id.toLowerCase() === rawZone.toLowerCase() ||
            z.name.toLowerCase().includes(rawZone.toLowerCase())
        ) ?? null;

      if (!matched) {
        return {
          prepared: false,
          message: "Please ask the person which Indore area they are in from list_zone_names.",
        };
      }

      const message = String(args.message ?? "").trim();
      const peopleRaw = Number(args.peopleAffected);
      if (!message || !Number.isFinite(peopleRaw) || peopleRaw < 1) {
        return {
          prepared: false,
          message: "Ask one missing detail (short message or number of people) before preparing the summary.",
        };
      }

      const peopleAffected = Math.min(500, Math.round(peopleRaw));
      const lifeThreat = Boolean(args.lifeThreat) || detectsLifeRisk(message);
      const allowed: ReportNeed[] = [
        "boat",
        "evacuation",
        "medical",
        "food",
        "water",
        "shelter",
        "power",
      ];
      const needs = Array.isArray(args.needs)
        ? args.needs.filter((n): n is ReportNeed =>
            allowed.includes(n as ReportNeed)
          )
        : [];

      const allowedDisasters: DisasterType[] = [
        "flood",
        "earthquake",
        "cyclone",
        "landslide",
        "fire",
        "building_collapse",
        "heatwave",
        "industrial_accident",
      ];
      const disasterType: DisasterType = allowedDisasters.includes(
        args.disasterType as DisasterType
      )
        ? (args.disasterType as DisasterType)
        : "flood";

      pendingActions.push({
        id: `PUB-${Date.now()}`,
        kind: "submit_public_report",
        label: "Confirm & submit my report",
        summary: `${matched.id} (${matched.name}) · ${disasterType.replace(/_/g, " ")} · ${peopleAffected} people · ${message}${
          lifeThreat ? " · Immediate danger flagged" : ""
        }`,
        zoneId: matched.id,
        zoneName: matched.name,
        publicReport: {
          zoneId: matched.id,
          disasterType,
          message,
          peopleAffected,
          lifeThreat,
          needs: needs.length > 0 ? needs : lifeThreat ? ["evacuation", "medical"] : ["evacuation"],
        },
      });

      return {
        prepared: true,
        zoneId: matched.id,
        zoneName: matched.name,
        peopleAffected,
        lifeThreat,
        requiresCitizenConfirmation: true,
      };
    }

    default:
      // Block any non-public function strictly on the server
      return {
        error: "Access denied. Public Help desk cannot access internal data or other people's reports.",
      };
  }
}

export function buildOfficerFallback(
  userText: string,
  snapshot: OfficerSnapshot,
  pendingActions: PendingAction[],
  reason: string
): string {
  const lower = userText.toLowerCase();
  if (/which.*first|top|urgent|priority/.test(lower)) {
    const top = snapshot.zones[0];
    if (!top) return `AI unavailable (${reason}). No zone data is loaded right now.`;
    return `AI unavailable (${reason}). Top priority from live data is ${top.id} (${top.name}), score ${top.score}/100 (${top.severity}), ${top.estimatedPeopleAffected} people affected, waiting ${top.minutesWithoutHelp} min. Main reason: ${top.scoreBreakdown.reasons[0]}.`;
  }
  if (/silent|check/.test(lower)) {
    const res = executeOfficerTool("list_silent_zones", {}, snapshot, pendingActions) as {
      silentZones: { id: string; name: string; minutesWithoutHelp: number }[];
    };
    const names = res.silentZones.map((z) => `${z.id} ${z.name} (${z.minutesWithoutHelp}m)`).join("; ");
    return `AI unavailable (${reason}). Silent/unverified hazard zones: ${names || "none"}. Never assume a silent zone is safe.`;
  }
  if (/nearest|boat|ambulance|team|unit/.test(lower)) {
    const type = /boat/.test(lower)
      ? "boat"
      : /ambulance|medical/.test(lower)
      ? "ambulance"
      : /team/.test(lower)
      ? "team"
      : "any";
    const zone = matchZone(snapshot.zones, userText) ?? snapshot.zones[0];
    if (!zone) return `AI unavailable (${reason}). No zone found.`;
    const res = executeOfficerTool(
      "find_nearest_free_unit",
      { zoneQuery: zone.id, resourceType: type },
      snapshot,
      pendingActions
    );
    if (!res.found) return `AI unavailable (${reason}). ${String(res.message)}`;
    return `AI unavailable (${reason}). Nearest free ${String(res.type)} for ${zone.id} (${zone.name}) is ${String(res.unitName)} (${String(res.distanceKm)} km, ETA ${String(res.estimatedEtaMinutes)} min).`;
  }
  return `AI unavailable right now (${reason}). You can still ask about top priority zones, silent zones, or nearest free units using live app data, or open the Zones and Resources pages directly.`;
}
