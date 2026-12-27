export type SeverityLevel = "critical" | "high" | "moderate" | "low";

export type DisasterType =
  | "flood"
  | "earthquake"
  | "cyclone"
  | "landslide"
  | "fire"
  | "building_collapse"
  | "heatwave"
  | "industrial_accident";

export type ReportSource = "app" | "web" | "sms" | "call" | "field";

export type VerificationStatus = "verified" | "unverified" | "duplicate" | "merged";

export type ReportNeed =
  | "boat"
  | "evacuation"
  | "medical"
  | "food"
  | "water"
  | "shelter"
  | "power";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Report {
  id: string;
  zoneId: string;
  disasterType?: DisasterType;
  disasterDetails?: Record<string, string>;
  title: string;
  description: string;
  reporterName: string;
  reporterPhone: string;
  source: ReportSource;
  location: GeoPoint;
  landmark: string;
  peopleAffected: number;
  vulnerableCount: number;
  needs: ReportNeed[];
  waterDepthCm: number;
  immediateLifeThreat: boolean;
  status: VerificationStatus;
  duplicateOfId?: string;
  photoAttached?: boolean;
  offlineQueued?: boolean;
  confidence: number; // 0..100
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  notes?: string;
}

export interface ZoneScoringFactors {
  immediateThreatToLife: number; // 0..100 (weight 35%)
  peopleAffected: number; // 0..100 (weight 20%)
  vulnerablePeople: number; // 0..100 (weight 15%)
  hazardSeverityAndForecast: number; // 0..100 (weight 15%)
  isolationAndAccess: number; // 0..100 (weight 10%)
  timeWithoutHelp: number; // 0..100 (weight 5%)
}

export interface ZoneScoreBreakdown {
  totalScore: number; // 0..100
  level: SeverityLevel;
  overrideApplied: boolean;
  overrideReason?: string;
  factors: ZoneScoringFactors;
  weightedContributions: ZoneScoringFactors;
  reasons: string[];
}

export interface Zone {
  id: string;
  name: string;
  wardRange: string;
  disasterType?: DisasterType;
  center: GeoPoint;
  radiusMeters: number;
  populationAtRisk: number;
  hazardSeverity: number; // 0..100 base weather/hydrology severity
  forecastTrend: "rising" | "steady" | "receding";
  rainfallMmPerHr: number;
  accessDifficulty: "severe" | "moderate" | "clear";
  accessScore: number; // 0..100
  accessNotes: string;
  minutesWithoutHelp: number;
  isSilentZone: boolean;
  silentZoneReason?: string;
  manualOverrideLevel?: SeverityLevel;
  manualOverrideReason?: string;
  lastVerifiedAt: string;
  // Computed fields populated by scoring engine
  score: number;
  severity: SeverityLevel;
  scoreBreakdown: ZoneScoreBreakdown;
  activeReportCount: number;
  verifiedReportCount: number;
  estimatedPeopleAffected: number;
  estimatedVulnerable: number;
  hasConfirmedLifeThreat: boolean;
}

export type ResourceType = "team" | "boat" | "ambulance" | "supply" | "shelter";

export type ResourceStatus =
  | "available"
  | "assigned"
  | "en_route"
  | "deployed"
  | "returning"
  | "maintenance";

export interface Resource {
  id: string;
  name: string;
  callsign: string;
  type: ResourceType;
  agency: string;
  baseName: string;
  location: GeoPoint;
  capacity: number; // persons for team/boat/ambulance/shelter, kits for supply
  capacityUnit: string;
  status: ResourceStatus;
  assignedZoneId?: string;
  etaMinutes?: number;
  contact: string;
  notes?: string;
  canAccessSevere: boolean;
}

export type AlertChannel = "app" | "sms" | "radio";

export type AlertStatus = "pending" | "delivered" | "acknowledged" | "escalated";

export interface Alert {
  id: string;
  zoneId: string;
  title: string;
  message: string;
  severity: SeverityLevel;
  channels: AlertChannel[];
  recipientGroup: string;
  status: AlertStatus;
  createdAt: string;
  deliveredAt?: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  escalatedAt?: string;
  escalationLevel: number;
  relatedResourceIds?: string[];
}

export type RecommendationStatus = "pending" | "approved" | "edited" | "rejected";

export interface AllocationRecommendation {
  id: string;
  zoneId: string;
  zoneName: string;
  zoneSeverity: SeverityLevel;
  zoneScore: number;
  resourceId: string;
  resourceName: string;
  resourceType: ResourceType;
  distanceKm: number;
  estimatedEtaMinutes: number;
  confidence: number;
  rationale: string;
  status: RecommendationStatus;
  decisionReason?: string;
  decidedBy?: string;
  decidedAt?: string;
  overrideResourceId?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  category: "report" | "zone" | "dispatch" | "alert" | "complaint" | "system";
  action: string;
  details: string;
  entityId?: string;
}

export type ComplaintCategory =
  | "no_help"
  | "delayed_response"
  | "rude_behaviour"
  | "unfair_distribution"
  | "other";

export type ComplaintStatus = "received" | "under_review" | "replied" | "closed";

export interface ComplaintReply {
  id: string;
  author: string;
  message: string;
  createdAt: string;
}

export interface Complaint {
  id: string; // e.g. CMP-2026-001
  category: ComplaintCategory;
  zoneId: string;
  locationText: string;
  department: string;
  description: string;
  lifeThreatening: boolean;
  photoName?: string;
  photoDataUrl?: string; // small optional preview kept locally in browser
  complainantName?: string; // NEVER shown on public track page
  complainantPhone?: string; // NEVER shown on public track page
  isAnonymous: boolean;
  status: ComplaintStatus;
  escalatedToSenior: boolean;
  escalatedAt?: string;
  replies: ComplaintReply[];
  closeReason?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RescueState {
  zones: Zone[];
  reports: Report[];
  resources: Resource[];
  alerts: Alert[];
  recommendations: AllocationRecommendation[];
  auditLog: AuditEntry[];
  complaints: Complaint[];
  lastSyncedAt: string;
  offlineMode: boolean;
  isSimulated: true;
}
