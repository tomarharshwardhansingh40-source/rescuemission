"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from "react";
import { generateRecommendations } from "@/lib/allocation";
import { buildInitialState, INITIAL_COMPLAINTS } from "@/lib/demo-data";
import { recomputeAllZones } from "@/lib/scoring";
import type {
  Alert,
  AlertChannel,
  AuditEntry,
  Complaint,
  ComplaintCategory,
  DisasterType,
  Report,
  ReportNeed,
  ReportSource,
  RescueState,
  ResourceStatus,
  SeverityLevel,
  VerificationStatus,
} from "@/types/rescue";

const STORAGE_KEY = "rescuemission_indore_state_v1";

function makeAudit(
  category: AuditEntry["category"],
  action: string,
  details: string,
  entityId?: string,
  actor = "Control Room Officer"
): AuditEntry {
  return {
    id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    actor,
    category,
    action,
    details,
    entityId,
  };
}

export interface NewReportInput {
  id?: string;
  zoneId: string;
  disasterType?: DisasterType;
  disasterDetails?: Record<string, string>;
  title: string;
  description: string;
  reporterName: string;
  reporterPhone: string;
  source: ReportSource;
  landmark: string;
  peopleAffected: number;
  vulnerableCount: number;
  needs: ReportNeed[];
  waterDepthCm: number;
  immediateLifeThreat: boolean;
  initialStatus?: VerificationStatus;
  lat?: number;
  lng?: number;
}

export interface NewAlertInput {
  zoneId: string;
  title: string;
  message: string;
  severity: SeverityLevel;
  channels: AlertChannel[];
  recipientGroup: string;
}

export interface NewComplaintInput {
  category: ComplaintCategory;
  zoneId: string;
  locationText: string;
  department: string;
  description: string;
  lifeThreatening: boolean;
  photoName?: string;
  photoDataUrl?: string;
  complainantName?: string;
  complainantPhone?: string;
}

type Action =
  | { type: "HYDRATE"; state: RescueState }
  | {
      type: "SYNC_SHARED_RECORDS";
      reports: Report[];
      complaints: Complaint[];
    }
  | { type: "RESET" }
  | { type: "TOGGLE_OFFLINE" }
  | { type: "SYNC_OFFLINE" }
  | { type: "ADD_REPORT"; payload: NewReportInput }
  | { type: "SET_REPORT_STATUS"; id: string; status: VerificationStatus; note?: string }
  | { type: "MERGE_DUPLICATE"; duplicateId: string; targetId: string }
  | {
      type: "OVERRIDE_ZONE";
      zoneId: string;
      level?: SeverityLevel;
      reason?: string;
    }
  | { type: "CLEAR_SILENT_FLAG"; zoneId: string; note: string }
  | {
      type: "DECIDE_RECOMMENDATION";
      id: string;
      decision: "approved" | "edited" | "rejected";
      reason: string;
      overrideResourceId?: string;
    }
  | {
      type: "UPDATE_RESOURCE_STATUS";
      id: string;
      status: ResourceStatus;
      assignedZoneId?: string;
    }
  | {
      type: "APPROVE_ZONE_DISPATCH";
      zoneId: string;
      resourceIds: string[];
      reason: string;
    }
  | {
      type: "REJECT_RECOMMENDATION";
      zoneId: string;
      resourceIds: string[];
      reason: string;
    }
  | { type: "FLAG_SILENT_CHECK"; zoneId: string }
  | { type: "SIMULATE_FLOOD" }
  | { type: "SEND_ALERT"; payload: NewAlertInput }
  | { type: "ACK_ALERT"; id: string; by: string }
  | { type: "ESCALATE_ALERT"; id: string }
  | { type: "SUBMIT_COMPLAINT"; id: string; payload: NewComplaintInput }
  | { type: "MARK_COMPLAINT_REVIEW"; id: string }
  | { type: "REPLY_COMPLAINT"; id: string; author: string; message: string }
  | { type: "ESCALATE_COMPLAINT"; id: string }
  | { type: "CLOSE_COMPLAINT"; id: string; reason: string };

function recomputeDerived(state: RescueState): RescueState {
  const zones = recomputeAllZones(state.zones, state.reports);
  const recommendations = generateRecommendations(
    zones,
    state.resources,
    state.reports,
    state.recommendations
  );
  return {
    ...state,
    zones,
    recommendations,
    lastSyncedAt: new Date().toISOString(),
  };
}

function reducer(state: RescueState, action: Action): RescueState {
  switch (action.type) {
    case "HYDRATE":
      return recomputeDerived({
        ...action.state,
        complaints: Array.isArray(action.state.complaints)
          ? action.state.complaints
          : INITIAL_COMPLAINTS,
      });

    case "SYNC_SHARED_RECORDS": {
      if (action.reports.length === 0 && action.complaints.length === 0) {
        return state;
      }
      const reportMap = new Map(state.reports.map((r) => [r.id, r]));
      for (const sr of action.reports) {
        reportMap.set(sr.id, sr);
      }
      const complaintMap = new Map(state.complaints.map((c) => [c.id, c]));
      for (const sc of action.complaints) {
        complaintMap.set(sc.id, sc);
      }
      const mergedReports = Array.from(reportMap.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      const mergedComplaints = Array.from(complaintMap.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      return recomputeDerived({
        ...state,
        reports: mergedReports,
        complaints: mergedComplaints,
      });
    }

    case "RESET":
      return buildInitialState();

    case "TOGGLE_OFFLINE": {
      const nextOffline = !state.offlineMode;
      return {
        ...state,
        offlineMode: nextOffline,
        auditLog: [
          makeAudit(
            "system",
            nextOffline
              ? "Switched intake to Offline Capture Mode"
              : "Restored network connection",
            nextOffline
              ? "New field reports will queue locally until synced."
              : "Pending offline reports can now sync to the control room board."
          ),
          ...state.auditLog,
        ],
      };
    }

    case "SYNC_OFFLINE": {
      const queuedCount = state.reports.filter((r) => r.offlineQueued).length;
      if (queuedCount === 0) return { ...state, offlineMode: false };
      const reports = state.reports.map((r) =>
        r.offlineQueued
          ? { ...r, offlineQueued: false, updatedAt: new Date().toISOString() }
          : r
      );
      return recomputeDerived({
        ...state,
        offlineMode: false,
        reports,
        auditLog: [
          makeAudit(
            "system",
            `Synced ${queuedCount} offline report${queuedCount > 1 ? "s" : ""}`,
            "Locally queued reports added to active triage and zone scoring."
          ),
          ...state.auditLog,
        ],
      });
    }

    case "ADD_REPORT": {
      const zone = state.zones.find((z) => z.id === action.payload.zoneId);
      const jitterLat = (Math.random() - 0.5) * 0.004;
      const jitterLng = (Math.random() - 0.5) * 0.004;
      const id = action.payload.id?.trim() || `R-${101 + state.reports.length}`;
      const now = new Date().toISOString();
      const newReport: Report = {
        id,
        zoneId: action.payload.zoneId,
        disasterType: action.payload.disasterType ?? "flood",
        disasterDetails: action.payload.disasterDetails,
        title: action.payload.title.trim(),
        description: action.payload.description.trim(),
        reporterName: action.payload.reporterName.trim() || "Anonymous Citizen",
        reporterPhone: action.payload.reporterPhone.trim() || "Unlisted",
        source: action.payload.source,
        location: {
          lat: action.payload.lat ?? (zone ? zone.center.lat + jitterLat : 22.7196),
          lng: action.payload.lng ?? (zone ? zone.center.lng + jitterLng : 75.8577),
        },
        landmark: action.payload.landmark.trim() || zone?.name || "Indore",
        peopleAffected: Math.max(1, action.payload.peopleAffected),
        vulnerableCount: Math.max(0, action.payload.vulnerableCount),
        needs:
          action.payload.needs.length > 0 ? action.payload.needs : ["evacuation"],
        waterDepthCm: Math.max(0, action.payload.waterDepthCm),
        immediateLifeThreat: action.payload.immediateLifeThreat,
        status: action.payload.initialStatus ?? "unverified",
        offlineQueued: state.offlineMode,
        confidence:
          action.payload.initialStatus === "verified"
            ? 95
            : action.payload.source === "field"
            ? 86
            : 74,
        createdAt: now,
        updatedAt: now,
      };
      const reports = [newReport, ...state.reports];
      return recomputeDerived({
        ...state,
        reports,
        auditLog: [
          makeAudit(
            "report",
            `Logged ${state.offlineMode ? "offline-queued " : ""}report ${id}`,
            `${newReport.title} (${newReport.peopleAffected} affected, ${newReport.source.toUpperCase()}) in ${
              zone?.name ?? newReport.zoneId
            }.`,
            id,
            newReport.reporterName
          ),
          ...state.auditLog,
        ],
      });
    }

    case "SET_REPORT_STATUS": {
      const reports = state.reports.map((r) =>
        r.id === action.id
          ? {
              ...r,
              status: action.status,
              confidence: action.status === "verified" ? Math.max(r.confidence, 92) : r.confidence,
              updatedAt: new Date().toISOString(),
              notes: action.note ?? r.notes,
            }
          : r
      );
      const target = state.reports.find((r) => r.id === action.id);
      return recomputeDerived({
        ...state,
        reports,
        auditLog: [
          makeAudit(
            "report",
            `Marked report ${action.id} as ${action.status}`,
            `${target?.title ?? action.id}${action.note ? ` — ${action.note}` : ""}`,
            action.id
          ),
          ...state.auditLog,
        ],
      });
    }

    case "MERGE_DUPLICATE": {
      const dup = state.reports.find((r) => r.id === action.duplicateId);
      const target = state.reports.find((r) => r.id === action.targetId);
      if (!dup || !target || dup.id === target.id) return state;

      const reports = state.reports.map((r) => {
        if (r.id === dup.id) {
          return {
            ...r,
            status: "merged" as const,
            duplicateOfId: target.id,
            updatedAt: new Date().toISOString(),
            notes: `Merged into ${target.id} to prevent double counting.`,
          };
        }
        if (r.id === target.id) {
          const mergedNeeds = Array.from(new Set([...r.needs, ...dup.needs]));
          return {
            ...r,
            peopleAffected: Math.max(r.peopleAffected, dup.peopleAffected),
            vulnerableCount: Math.max(r.vulnerableCount, dup.vulnerableCount),
            waterDepthCm: Math.max(r.waterDepthCm, dup.waterDepthCm),
            immediateLifeThreat: r.immediateLifeThreat || dup.immediateLifeThreat,
            needs: mergedNeeds,
            confidence: Math.min(99, Math.max(r.confidence, 90) + 4),
            updatedAt: new Date().toISOString(),
          };
        }
        return r;
      });
      return recomputeDerived({
        ...state,
        reports,
        auditLog: [
          makeAudit(
            "report",
            `Merged duplicate ${dup.id} into ${target.id}`,
            `Consolidated needs and kept highest headcount (${Math.max(
              dup.peopleAffected,
              target.peopleAffected
            )} affected) without double-counting.`,
            target.id
          ),
          ...state.auditLog,
        ],
      });
    }

    case "OVERRIDE_ZONE": {
      const zones = state.zones.map((z) =>
        z.id === action.zoneId
          ? {
              ...z,
              manualOverrideLevel: action.level,
              manualOverrideReason: action.reason,
            }
          : z
      );
      const target = state.zones.find((z) => z.id === action.zoneId);
      return recomputeDerived({
        ...state,
        zones,
        auditLog: [
          makeAudit(
            "zone",
            action.level
              ? `Overrode ${action.zoneId} priority to ${action.level.toUpperCase()}`
              : `Cleared manual priority override on ${action.zoneId}`,
            `${target?.name ?? action.zoneId}${
              action.reason ? ` — Reason: ${action.reason}` : ""
            }`,
            action.zoneId
          ),
          ...state.auditLog,
        ],
      });
    }

    case "CLEAR_SILENT_FLAG": {
      const zones = state.zones.map((z) =>
        z.id === action.zoneId
          ? {
              ...z,
              isSilentZone: false,
              lastVerifiedAt: new Date().toISOString(),
              minutesWithoutHelp: 12,
            }
          : z
      );
      const target = state.zones.find((z) => z.id === action.zoneId);
      return recomputeDerived({
        ...state,
        zones,
        auditLog: [
          makeAudit(
            "zone",
            `Verified silent zone ${action.zoneId}`,
            `${target?.name ?? action.zoneId} — ${action.note}`,
            action.zoneId
          ),
          ...state.auditLog,
        ],
      });
    }

    case "DECIDE_RECOMMENDATION": {
      const rec = state.recommendations.find((r) => r.id === action.id);
      if (!rec) return state;

      const selectedResourceId =
        action.decision === "edited" && action.overrideResourceId
          ? action.overrideResourceId
          : rec.resourceId;
      const selectedResource = state.resources.find(
        (res) => res.id === selectedResourceId
      );
      const now = new Date().toISOString();

      const recommendations = state.recommendations.map((r) =>
        r.id === action.id
          ? {
              ...r,
              status: action.decision,
              decisionReason: action.reason,
              decidedBy: "Control Room Officer",
              decidedAt: now,
              overrideResourceId:
                action.decision === "edited" ? selectedResourceId : undefined,
            }
          : r
      );

      let resources = state.resources;
      let alerts = state.alerts;

      if (action.decision === "approved" || action.decision === "edited") {
        resources = state.resources.map((res) =>
          res.id === selectedResourceId
            ? {
                ...res,
                status: "en_route" as const,
                assignedZoneId: rec.zoneId,
                etaMinutes: rec.estimatedEtaMinutes,
              }
            : res
        );
        const dispatchAlert: Alert = {
          id: `A-${String(state.alerts.length + 1).padStart(2, "0")}`,
          zoneId: rec.zoneId,
          title: `DISPATCH: ${selectedResource?.name ?? rec.resourceName} → ${rec.zoneName}`,
          message: `Officer ${action.decision} dispatch (ETA ~${rec.estimatedEtaMinutes} min). Reason: ${action.reason}`,
          severity: rec.zoneSeverity,
          channels: ["app", "sms"],
          recipientGroup: `${selectedResource?.callsign ?? "Unit"} · Field Command`,
          status: "delivered",
          createdAt: now,
          deliveredAt: now,
          escalationLevel: 0,
          relatedResourceIds: [selectedResourceId],
        };
        alerts = [dispatchAlert, ...state.alerts];
      }

      return recomputeDerived({
        ...state,
        recommendations,
        resources,
        alerts,
        auditLog: [
          makeAudit(
            "dispatch",
            `${action.decision.toUpperCase()} dispatch for ${rec.zoneName}`,
            `Unit: ${selectedResource?.name ?? rec.resourceName}. Reason: ${action.reason}`,
            rec.id
          ),
          ...state.auditLog,
        ],
      });
    }

    case "UPDATE_RESOURCE_STATUS": {
      const resources = state.resources.map((r) =>
        r.id === action.id
          ? {
              ...r,
              status: action.status,
              assignedZoneId:
                action.status === "available" || action.status === "maintenance"
                  ? undefined
                  : action.assignedZoneId ?? r.assignedZoneId,
              etaMinutes:
                action.status === "deployed"
                  ? 0
                  : action.status === "available"
                  ? undefined
                  : r.etaMinutes,
            }
          : r
      );
      const target = state.resources.find((r) => r.id === action.id);
      return recomputeDerived({
        ...state,
        resources,
        auditLog: [
          makeAudit(
            "dispatch",
            `Updated ${target?.name ?? action.id} to ${action.status}`,
            action.assignedZoneId
              ? `Assigned zone: ${action.assignedZoneId}`
              : "Status updated by officer.",
            action.id
          ),
          ...state.auditLog,
        ],
      });
    }

    case "APPROVE_ZONE_DISPATCH": {
      const zone = state.zones.find((z) => z.id === action.zoneId);
      if (!zone) return state;

      // Never assign a busy unit — strictly filter to currently available units
      const validIds = action.resourceIds.filter((id) =>
        state.resources.some((r) => r.id === id && r.status === "available")
      );
      if (validIds.length === 0) return state;

      const assignedNames = state.resources
        .filter((r) => validIds.includes(r.id))
        .map((r) => r.name);
      const now = new Date().toISOString();

      const resources = state.resources.map((res) =>
        validIds.includes(res.id)
          ? {
              ...res,
              status: "en_route" as const,
              assignedZoneId: zone.id,
              etaMinutes: 14,
            }
          : res
      );

      const recommendations = state.recommendations.map((rec) =>
        rec.zoneId === zone.id && validIds.includes(rec.resourceId)
          ? {
              ...rec,
              status: "approved" as const,
              decisionReason: action.reason,
              decidedBy: "Control Room Officer (Demo)",
              decidedAt: now,
            }
          : rec
      );

      const alertId = `A-${String(state.alerts.length + 1).padStart(2, "0")}`;
      const simAlert: Alert = {
        id: alertId,
        zoneId: zone.id,
        title: `SIMULATED ALERT → ${zone.name} (${validIds.length} unit${
          validIds.length > 1 ? "s" : ""
        } dispatched)`,
        message: `Assigned ${assignedNames.join(
          ", "
        )}. Officer approved in demo mode — no real authorities or services contacted.`,
        severity: zone.severity,
        channels: ["app", "sms"],
        recipientGroup: "Indore District EOC (Simulated)",
        status: "delivered",
        createdAt: now,
        deliveredAt: now,
        escalationLevel: 0,
        relatedResourceIds: validIds,
      };

      return recomputeDerived({
        ...state,
        resources,
        recommendations,
        alerts: [simAlert, ...state.alerts],
        auditLog: [
          makeAudit(
            "dispatch",
            `Approved simulated dispatch for ${zone.id}`,
            `Marked busy: ${assignedNames.join(", ")}. Reason: ${action.reason}`,
            alertId
          ),
          ...state.auditLog,
        ],
      });
    }

    case "REJECT_RECOMMENDATION": {
      const zone = state.zones.find((z) => z.id === action.zoneId);
      const unitNames = state.resources
        .filter((r) => action.resourceIds.includes(r.id))
        .map((r) => r.name);
      return {
        ...state,
        auditLog: [
          makeAudit(
            "dispatch",
            `Rejected recommendation for ${action.zoneId}`,
            `Zone: ${zone?.name ?? action.zoneId}. Units skipped: ${
              unitNames.join(", ") || "none"
            }. Reason: ${action.reason}`,
            action.zoneId
          ),
          ...state.auditLog,
        ],
      };
    }

    case "FLAG_SILENT_CHECK": {
      const zone = state.zones.find((z) => z.id === action.zoneId);
      if (!zone) return state;
      const now = new Date().toISOString();
      const alertId = `A-${String(state.alerts.length + 1).padStart(2, "0")}`;
      const reconAlert: Alert = {
        id: alertId,
        zoneId: zone.id,
        title: `CHECK NOW: Silent zone verification requested — ${zone.name}`,
        message:
          "Officer flagged this low-data hazard zone for immediate patrol verification. Escalates in 30s if unacknowledged (SIMULATED).",
        severity: zone.severity === "low" ? "moderate" : zone.severity,
        channels: ["app", "radio"],
        recipientGroup: "Recon Patrol · Indore EOC (Simulated)",
        status: "delivered",
        createdAt: now,
        deliveredAt: now,
        escalationLevel: 0,
      };
      return {
        ...state,
        alerts: [reconAlert, ...state.alerts],
        auditLog: [
          makeAudit(
            "zone",
            `Flagged silent zone ${zone.id} for Check Now`,
            `Dispatched verification alert ${alertId} for ${zone.name}. Low confidence never lowers priority.`,
            zone.id
          ),
          ...state.auditLog,
        ],
      };
    }

    case "SIMULATE_FLOOD": {
      const now = new Date().toISOString();
      const waveNum =
        state.auditLog.filter((a) => a.action.startsWith("Simulated flood surge")).length + 1;

      const updatedZones = state.zones.map((z) => {
        const rainBoost = z.id === "Z-04" || z.id === "Z-03" ? 16 : z.id === "Z-08" ? 6 : 11;
        const hazBoost = z.id === "Z-04" || z.id === "Z-03" ? 12 : z.id === "Z-08" ? 5 : 8;
        return {
          ...z,
          rainfallMmPerHr: Math.min(98, z.rainfallMmPerHr + rainBoost),
          hazardSeverity: Math.min(98, z.hazardSeverity + hazBoost),
          forecastTrend: z.id === "Z-08" ? z.forecastTrend : ("rising" as const),
          minutesWithoutHelp: z.minutesWithoutHelp + 18,
          accessScore: Math.min(98, z.accessScore + (z.id === "Z-08" ? 2 : 7)),
          accessDifficulty:
            z.accessScore + 7 >= 75
              ? ("severe" as const)
              : z.accessScore + 7 >= 45
              ? ("moderate" as const)
              : z.accessDifficulty,
        };
      });

      const id1 = `R-${101 + state.reports.length}`;
      const id2 = `R-${102 + state.reports.length}`;
      const targetA = updatedZones.find((z) => z.id === "Z-04") ?? updatedZones[0];
      const targetB = updatedZones.find((z) => z.id === "Z-03") ?? updatedZones[1];

      const waveReports: Report[] = [
        {
          id: id1,
          zoneId: targetA.id,
          title: `Surge Wave #${waveNum}: Rising bund overflow trapping seniors`,
          description:
            "Simulated cloudburst surge pushed 1.5 m water into residential lane. Elderly residents requesting urgent boat evacuation.",
          reporterName: "Simulated Sensor / Citizen",
          reporterPhone: "Demo Local",
          source: "app",
          location: {
            lat: targetA.center.lat + (Math.random() - 0.5) * 0.004,
            lng: targetA.center.lng + (Math.random() - 0.5) * 0.004,
          },
          landmark: `${targetA.name} low pocket`,
          peopleAffected: 14 + waveNum * 3,
          vulnerableCount: 4 + waveNum,
          needs: ["boat", "evacuation", "medical"],
          waterDepthCm: 148,
          immediateLifeThreat: true,
          status: "verified",
          confidence: 95,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: id2,
          zoneId: targetB.id,
          title: `Surge Wave #${waveNum}: Underpass & street water rising fast`,
          description:
            "Simulated heavy runoff report: hostel approach blocked, drinking water and evacuation support requested.",
          reporterName: "Simulated Field Relay",
          reporterPhone: "Demo Local",
          source: "sms",
          location: {
            lat: targetB.center.lat + (Math.random() - 0.5) * 0.004,
            lng: targetB.center.lng + (Math.random() - 0.5) * 0.004,
          },
          landmark: `${targetB.name} main corridor`,
          peopleAffected: 18 + waveNum * 2,
          vulnerableCount: 3,
          needs: ["water", "evacuation"],
          waterDepthCm: 112,
          immediateLifeThreat: false,
          status: "unverified",
          confidence: 76,
          createdAt: now,
          updatedAt: now,
        },
      ];

      const alertId = `A-${String(state.alerts.length + 1).padStart(2, "0")}`;
      const surgeAlert: Alert = {
        id: alertId,
        zoneId: targetA.id,
        title: `SURGE WAVE #${waveNum}: Heavy rainfall spike across Indore`,
        message: `Added ${id1} & ${id2} and raised rainfall/water levels. Escalates in 30s if unacknowledged (SIMULATED).`,
        severity: "critical",
        channels: ["app", "sms"],
        recipientGroup: "All Indore Units (Simulated)",
        status: "delivered",
        createdAt: now,
        deliveredAt: now,
        escalationLevel: 0,
      };

      return recomputeDerived({
        ...state,
        zones: updatedZones,
        reports: [...waveReports, ...state.reports],
        alerts: [surgeAlert, ...state.alerts],
        auditLog: [
          makeAudit(
            "system",
            `Simulated flood surge wave #${waveNum}`,
            `Injected ${id1} (verified life-threat in ${targetA.id}) & ${id2} (${targetB.id}); raised rainfall & hazard across zones.`,
            alertId,
            "Flood Simulator"
          ),
          ...state.auditLog,
        ],
      });
    }

    case "SEND_ALERT": {
      const id = `A-${String(state.alerts.length + 1).padStart(2, "0")}`;
      const now = new Date().toISOString();
      const alert: Alert = {
        id,
        zoneId: action.payload.zoneId,
        title: action.payload.title.trim(),
        message: action.payload.message.trim(),
        severity: action.payload.severity,
        channels:
          action.payload.channels.length > 0
            ? action.payload.channels
            : ["app", "sms"],
        recipientGroup: action.payload.recipientGroup.trim() || "District Responders",
        status: "delivered",
        createdAt: now,
        deliveredAt: now,
        escalationLevel: 0,
      };
      return {
        ...state,
        alerts: [alert, ...state.alerts],
        auditLog: [
          makeAudit(
            "alert",
            `Broadcast alert ${id} (${alert.severity.toUpperCase()})`,
            `Channels: ${alert.channels.join(", ").toUpperCase()} · To: ${alert.recipientGroup}`,
            id
          ),
          ...state.auditLog,
        ],
      };
    }

    case "ACK_ALERT": {
      const now = new Date().toISOString();
      const target = state.alerts.find((a) => a.id === action.id);
      const alerts = state.alerts.map((a) =>
        a.id === action.id
          ? {
              ...a,
              status: "acknowledged" as const,
              acknowledgedAt: now,
              acknowledgedBy: action.by,
            }
          : a
      );
      return {
        ...state,
        alerts,
        auditLog: [
          makeAudit(
            "alert",
            `Acknowledged alert ${action.id}`,
            `${target?.title ?? action.id} — by ${action.by}`,
            action.id
          ),
          ...state.auditLog,
        ],
      };
    }

    case "ESCALATE_ALERT": {
      const now = new Date().toISOString();
      const target = state.alerts.find((a) => a.id === action.id);
      const nextLevel = (target?.escalationLevel ?? 0) + 1;
      const alerts = state.alerts.map((a) =>
        a.id === action.id
          ? {
              ...a,
              status: "escalated" as const,
              escalatedAt: now,
              escalationLevel: nextLevel,
            }
          : a
      );
      return {
        ...state,
        alerts,
        auditLog: [
          makeAudit(
            "alert",
            `Escalated alert ${action.id} to Level ${nextLevel}`,
            `${target?.title ?? action.id} — escalated to District Collectorate duty desk.`,
            action.id
          ),
          ...state.auditLog,
        ],
      };
    }

    case "SUBMIT_COMPLAINT": {
      const now = new Date().toISOString();
      const name = action.payload.complainantName?.trim();
      const phone = action.payload.complainantPhone?.trim();
      const isAnonymous = !name && !phone;
      const complaint: Complaint = {
        id: action.id,
        category: action.payload.category,
        zoneId: action.payload.zoneId,
        locationText: action.payload.locationText.trim(),
        department: action.payload.department.trim(),
        description: action.payload.description.trim(),
        lifeThreatening: action.payload.lifeThreatening,
        photoName: action.payload.photoName,
        photoDataUrl: action.payload.photoDataUrl,
        complainantName: name || undefined,
        complainantPhone: phone || undefined,
        isAnonymous,
        status: "received",
        escalatedToSenior: false,
        replies: [],
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...state,
        complaints: [complaint, ...state.complaints],
        auditLog: [
          makeAudit(
            "complaint",
            `Received complaint ${complaint.id}`,
            `Category: ${complaint.category.replace(/_/g, " ")} · Dept: ${
              complaint.department
            } · ${complaint.isAnonymous ? "Anonymous" : "Identity kept private"}.`,
            complaint.id,
            "Public Intake (Demo)"
          ),
          ...state.auditLog,
        ],
      };
    }

    case "MARK_COMPLAINT_REVIEW": {
      const now = new Date().toISOString();
      const target = state.complaints.find((c) => c.id === action.id);
      if (!target || target.status === "closed") return state;
      const complaints = state.complaints.map((c) =>
        c.id === action.id && c.status === "received"
          ? { ...c, status: "under_review" as const, updatedAt: now }
          : c
      );
      return {
        ...state,
        complaints,
        auditLog: [
          makeAudit(
            "complaint",
            `Complaint ${action.id} marked under review`,
            `Department: ${target.department}.`,
            action.id
          ),
          ...state.auditLog,
        ],
      };
    }

    case "REPLY_COMPLAINT": {
      const now = new Date().toISOString();
      const trimmed = action.message.trim();
      if (!trimmed) return state;
      const target = state.complaints.find((c) => c.id === action.id);
      if (!target || target.status === "closed") return state;
      const reply = {
        id: `REP-${Date.now()}`,
        author: action.author,
        message: trimmed,
        createdAt: now,
      };
      const complaints = state.complaints.map((c) =>
        c.id === action.id
          ? {
              ...c,
              status: "replied" as const,
              replies: [...c.replies, reply],
              updatedAt: now,
            }
          : c
      );
      return {
        ...state,
        complaints,
        auditLog: [
          makeAudit(
            "complaint",
            `Replied to complaint ${action.id}`,
            `Reply recorded by ${action.author}.`,
            action.id,
            action.author
          ),
          ...state.auditLog,
        ],
      };
    }

    case "ESCALATE_COMPLAINT": {
      const now = new Date().toISOString();
      const target = state.complaints.find((c) => c.id === action.id);
      if (
        !target ||
        target.escalatedToSenior ||
        target.status === "replied" ||
        target.status === "closed"
      ) {
        return state;
      }
      const complaints = state.complaints.map((c) =>
        c.id === action.id
          ? {
              ...c,
              escalatedToSenior: true,
              escalatedAt: now,
              status: c.status === "received" ? ("under_review" as const) : c.status,
              updatedAt: now,
            }
          : c
      );
      return {
        ...state,
        complaints,
        auditLog: [
          makeAudit(
            "complaint",
            `Escalated complaint ${action.id} to Senior Officer`,
            `No reply within 30 seconds (demo timing). Routed to senior review view.`,
            action.id,
            "Escalation Timer"
          ),
          ...state.auditLog,
        ],
      };
    }

    case "CLOSE_COMPLAINT": {
      const reason = action.reason.trim();
      if (!reason) return state; // Closing strictly requires a written reason
      const now = new Date().toISOString();
      const target = state.complaints.find((c) => c.id === action.id);
      if (!target || target.status === "closed") return state;
      const complaints = state.complaints.map((c) =>
        c.id === action.id
          ? {
              ...c,
              status: "closed" as const,
              closeReason: reason,
              closedAt: now,
              updatedAt: now,
            }
          : c
      );
      return {
        ...state,
        complaints,
        auditLog: [
          makeAudit(
            "complaint",
            `Closed complaint ${action.id}`,
            `Reason: ${reason}`,
            action.id
          ),
          ...state.auditLog,
        ],
      };
    }

    default:
      return state;
  }
}

interface RescueStoreValue {
  state: RescueState;
  hydrated: boolean;
  actions: {
    syncSharedRecords: (reports: Report[], complaints: Complaint[]) => void;
    resetDemoData: () => void;
    toggleOfflineMode: () => void;
    syncOfflineReports: () => void;
    addReport: (payload: NewReportInput) => void;
    setReportStatus: (id: string, status: VerificationStatus, note?: string) => void;
    mergeDuplicate: (duplicateId: string, targetId: string) => void;
    overrideZoneSeverity: (zoneId: string, level?: SeverityLevel, reason?: string) => void;
    markSilentZoneVerified: (zoneId: string, note: string) => void;
    decideRecommendation: (
      id: string,
      decision: "approved" | "edited" | "rejected",
      reason: string,
      overrideResourceId?: string
    ) => void;
    updateResourceStatus: (
      id: string,
      status: ResourceStatus,
      assignedZoneId?: string
    ) => void;
    approveZoneDispatch: (zoneId: string, resourceIds: string[], reason: string) => void;
    rejectRecommendation: (zoneId: string, resourceIds: string[], reason: string) => void;
    flagSilentZoneCheck: (zoneId: string) => void;
    simulateFloodWave: () => void;
    sendAlert: (payload: NewAlertInput) => void;
    acknowledgeAlert: (id: string, by?: string) => void;
    escalateAlert: (id: string) => void;
    submitComplaint: (payload: NewComplaintInput, customId?: string) => string;
    markComplaintReview: (id: string) => void;
    replyToComplaint: (id: string, message: string, author?: string) => void;
    escalateComplaint: (id: string) => void;
    closeComplaint: (id: string, reason: string) => void;
  };
}

const RescueStoreContext = createContext<RescueStoreValue | null>(null);

export function RescueStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, buildInitialState);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage on client mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as RescueState;
        if (parsed && Array.isArray(parsed.zones) && Array.isArray(parsed.reports)) {
          dispatch({ type: "HYDRATE", state: parsed });
        }
      }
    } catch {
      // Ignore corrupt localStorage and continue with demo seed
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist to localStorage after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota exceeded or unavailable; in-memory state keeps running
    }
  }, [state, hydrated]);

  const actions = useMemo(
    () => ({
      syncSharedRecords: (reports: Report[], complaints: Complaint[]) =>
        dispatch({ type: "SYNC_SHARED_RECORDS", reports, complaints }),
      resetDemoData: () => {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          // ignore
        }
        dispatch({ type: "RESET" });
      },
      toggleOfflineMode: () => dispatch({ type: "TOGGLE_OFFLINE" }),
      syncOfflineReports: () => dispatch({ type: "SYNC_OFFLINE" }),
      addReport: (payload: NewReportInput) => dispatch({ type: "ADD_REPORT", payload }),
      setReportStatus: (id: string, status: VerificationStatus, note?: string) => {
        dispatch({ type: "SET_REPORT_STATUS", id, status, note });
        fetch("/api/officer/reports", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status, note }),
        }).catch(() => {});
      },
      mergeDuplicate: (duplicateId: string, targetId: string) =>
        dispatch({ type: "MERGE_DUPLICATE", duplicateId, targetId }),
      overrideZoneSeverity: (zoneId: string, level?: SeverityLevel, reason?: string) =>
        dispatch({ type: "OVERRIDE_ZONE", zoneId, level, reason }),
      markSilentZoneVerified: (zoneId: string, note: string) =>
        dispatch({ type: "CLEAR_SILENT_FLAG", zoneId, note }),
      decideRecommendation: (
        id: string,
        decision: "approved" | "edited" | "rejected",
        reason: string,
        overrideResourceId?: string
      ) =>
        dispatch({
          type: "DECIDE_RECOMMENDATION",
          id,
          decision,
          reason,
          overrideResourceId,
        }),
      updateResourceStatus: (
        id: string,
        status: ResourceStatus,
        assignedZoneId?: string
      ) => dispatch({ type: "UPDATE_RESOURCE_STATUS", id, status, assignedZoneId }),
      approveZoneDispatch: (zoneId: string, resourceIds: string[], reason: string) =>
        dispatch({ type: "APPROVE_ZONE_DISPATCH", zoneId, resourceIds, reason }),
      rejectRecommendation: (zoneId: string, resourceIds: string[], reason: string) =>
        dispatch({ type: "REJECT_RECOMMENDATION", zoneId, resourceIds, reason }),
      flagSilentZoneCheck: (zoneId: string) =>
        dispatch({ type: "FLAG_SILENT_CHECK", zoneId }),
      simulateFloodWave: () => dispatch({ type: "SIMULATE_FLOOD" }),
      sendAlert: (payload: NewAlertInput) => dispatch({ type: "SEND_ALERT", payload }),
      acknowledgeAlert: (id: string, by = "Control Room Officer") =>
        dispatch({ type: "ACK_ALERT", id, by }),
      escalateAlert: (id: string) => dispatch({ type: "ESCALATE_ALERT", id }),
      submitComplaint: (payload: NewComplaintInput, customId?: string) => {
        const nextNum = state.complaints.length + 1;
        const id = customId?.trim() || `CMP-2026-${String(nextNum).padStart(3, "0")}`;
        dispatch({ type: "SUBMIT_COMPLAINT", id, payload });
        return id;
      },
      markComplaintReview: (id: string) => {
        dispatch({ type: "MARK_COMPLAINT_REVIEW", id });
        fetch("/api/officer/complaints", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status: "under_review" }),
        }).catch(() => {});
      },
      replyToComplaint: (id: string, message: string, author = "Duty Officer (Demo)") => {
        dispatch({ type: "REPLY_COMPLAINT", id, author, message });
        fetch("/api/officer/complaints", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ complaintId: id, author, message }),
        }).catch(() => {});
      },
      escalateComplaint: (id: string) => {
        dispatch({ type: "ESCALATE_COMPLAINT", id });
        fetch("/api/officer/complaints", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, escalatedToSenior: true }),
        }).catch(() => {});
      },
      closeComplaint: (id: string, reason: string) => {
        dispatch({ type: "CLOSE_COMPLAINT", id, reason });
        fetch("/api/officer/complaints", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status: "closed", closeReason: reason }),
        }).catch(() => {});
      },
    }),
    [state.complaints.length]
  );

  const value = useMemo(
    () => ({ state, hydrated, actions }),
    [state, hydrated, actions]
  );

  return (
    <RescueStoreContext.Provider value={value}>
      {children}
    </RescueStoreContext.Provider>
  );
}

export function useRescueStore(): RescueStoreValue {
  const ctx = useContext(RescueStoreContext);
  if (!ctx) {
    throw new Error("useRescueStore must be used inside RescueStoreProvider");
  }
  return ctx;
}
