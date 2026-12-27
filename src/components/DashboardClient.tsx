"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  Edit3,
  Loader2,
  MapPin,
  Radio,
  RotateCcw,
  Waves,
  X,
} from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { haversineDistanceKm } from "@/lib/allocation";
import { FACTOR_LABELS, SCORING_WEIGHTS } from "@/lib/scoring";
import {
  NEED_LABELS,
  RESOURCE_TYPE_LABELS,
  formatRelativeTime,
  formatTimeIST,
} from "@/lib/format";
import { RescueMap } from "./RescueMap";
import type {
  Resource,
  ResourceType,
  SeverityLevel,
  Zone,
  ZoneScoringFactors,
} from "@/types/rescue";

/**
 * Priority styling strictly follows DESIGN.md:
 * red (#C62828) and amber (#E8A317 / #8C5E00) are reserved for priority only.
 * Always communicate priority with text as well as colour.
 */
const PRIORITY_META: Record<
  SeverityLevel,
  { label: string; badgeClass: string; barHex: string; textHex: string }
> = {
  critical: {
    label: "Critical",
    badgeClass: "border-critical bg-[#FBEAEA] text-critical",
    barHex: "#C62828",
    textHex: "#C62828",
  },
  high: {
    label: "High",
    badgeClass: "border-warning bg-[#FDF5E1] text-warning-ink",
    barHex: "#E8A317",
    textHex: "#8C5E00",
  },
  moderate: {
    label: "Moderate",
    badgeClass: "border-water bg-[#EBF3F7] text-water",
    barHex: "#2F6F8F",
    textHex: "#2F6F8F",
  },
  low: {
    label: "Low",
    badgeClass: "border-rule bg-canvas text-muted",
    barHex: "#4A5D67",
    textHex: "#4A5D67",
  },
};

function shortZoneLabel(zoneId: string): string {
  const num = Number(zoneId.replace(/^Z-0?/, ""));
  return Number.isFinite(num) ? `Zone ${num}` : zoneId;
}

function summarizeDispatchLabel(zone: Zone, picks: SuggestedUnit[]): string {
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

interface SuggestedUnit {
  resource: Resource;
  distanceKm: number;
  etaMinutes: number;
}

interface TriagePreview {
  mode: "gemini" | "fallback";
  model: string;
  language: string;
  people: number;
  vulnerablePeople: number;
  needs: string[];
  urgency: SeverityLevel;
  possibleDuplicate: {
    isDuplicate: boolean;
    matchedReportId: string | null;
    reason: string;
  };
  summary: string;
  note: string;
}

/**
 * Local unit recommender — never assigns busy units (`status !== "available"`).
 */
function pickAvailableUnitsForZone(zone: Zone, resources: Resource[]): SuggestedUnit[] {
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
          Math.round((distanceKm / speedKmh) * 60 + (zone.accessDifficulty === "severe" ? 6 : 2))
        );
        const accessPenalty = zone.accessDifficulty === "severe" && !r.canAccessSevere ? 40 : 0;
        return { resource: r, distanceKm, etaMinutes, fit: 100 - distanceKm * 6 - accessPenalty };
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

export function DashboardClient() {
  const { state, actions } = useRescueStore();
  // Zone details open in a side sheet when selected
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  // Live IST clock and 30-second escalation ticker
  const [clockIST, setClockIST] = useState<string>("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const sessionStartRef = useRef<number>(Date.now());
  const autoEscalatedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setNowMs(now.getTime());
      setClockIST(
        now.toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Automatically escalate unacknowledged session alerts after 30 seconds
  useEffect(() => {
    for (const alert of state.alerts) {
      if (
        (alert.status === "delivered" || alert.status === "pending") &&
        !autoEscalatedRef.current.has(alert.id)
      ) {
        const createdMs = new Date(alert.createdAt).getTime();
        if (createdMs >= sessionStartRef.current - 2000 && nowMs - createdMs >= 30_000) {
          autoEscalatedRef.current.add(alert.id);
          actions.escalateAlert(alert.id);
        }
      }
    }
  }, [nowMs, state.alerts, actions]);

  // Close side sheet on Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedZoneId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // SOS Intake Form state
  const [sosMessage, setSosMessage] = useState("");
  const [sosZoneId, setSosZoneId] = useState(state.zones[0]?.id ?? "Z-01");
  const [sosPeople, setSosPeople] = useState(6);
  const [sosLifeThreat, setSosLifeThreat] = useState(false);
  const [sosFeedback, setSosFeedback] = useState<string | null>(null);
  const [analyzingSos, setAnalyzingSos] = useState(false);
  const [triagePreview, setTriagePreview] = useState<TriagePreview | null>(null);

  // Recommend / Edit / Reject / Approve state per zone
  const [suggestedZoneId, setSuggestedZoneId] = useState<string | null>(null);
  const [suggestedUnits, setSuggestedUnits] = useState<SuggestedUnit[]>([]);
  const [noUnitsMsg, setNoUnitsMsg] = useState<string | null>(null);
  const [recActionMode, setRecActionMode] = useState<"none" | "edit" | "reject">("none");
  const [recReason, setRecReason] = useState("");
  const [swapResourceId, setSwapResourceId] = useState("");
  const [simulatedAlertBanner, setSimulatedAlertBanner] = useState<{
    id: string;
    zoneName: string;
    units: string[];
    timestamp: string;
  } | null>(null);

  useEffect(() => {
    if (suggestedZoneId !== selectedZoneId) {
      setSuggestedUnits([]);
      setNoUnitsMsg(null);
      setRecActionMode("none");
      setRecReason("");
    }
  }, [selectedZoneId, suggestedZoneId]);

  const selectedZone = useMemo(
    () => state.zones.find((z) => z.id === selectedZoneId) ?? null,
    [state.zones, selectedZoneId]
  );

  const lastReportByZone = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of state.reports) {
      const existing = map.get(r.zoneId);
      if (!existing || r.createdAt > existing) {
        map.set(r.zoneId, r.createdAt);
      }
    }
    return map;
  }, [state.reports]);

  const selectedZoneReports = useMemo(() => {
    if (!selectedZone) return [];
    return state.reports.filter(
      (r) => r.zoneId === selectedZone.id && r.status !== "merged"
    );
  }, [selectedZone, state.reports]);

  const assignedToSelectedZone = useMemo(() => {
    if (!selectedZone) return [];
    return state.resources.filter((r) => r.assignedZoneId === selectedZone.id);
  }, [selectedZone, state.resources]);

  const freeResources = useMemo(
    () => state.resources.filter((r) => r.status === "available"),
    [state.resources]
  );

  const summary = useMemo(() => {
    const activeReports = state.reports.filter(
      (r) => r.status !== "merged" && r.status !== "duplicate"
    );
    return {
      criticalZones: state.zones.filter((z) => z.severity === "critical").length,
      peopleAffected: activeReports.reduce((sum, r) => sum + r.peopleAffected, 0),
      activeReports: activeReports.length,
      availableUnits: state.resources.filter((r) => r.status === "available").length,
      busyUnits: state.resources.filter(
        (r) => r.status === "en_route" || r.status === "deployed" || r.status === "assigned"
      ).length,
      unackedAlerts: state.alerts.filter((a) => a.status !== "acknowledged").length,
    };
  }, [state]);

  const handleAnalyzeSos = async () => {
    const message = sosMessage.trim();
    if (!message) return;
    setAnalyzingSos(true);
    setTriagePreview(null);
    const zone = state.zones.find((z) => z.id === sosZoneId);
    const existingReports = state.reports
      .filter((r) => r.zoneId === sosZoneId && r.status !== "merged")
      .slice(0, 10)
      .map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        peopleAffected: r.peopleAffected,
      }));

    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          zoneName: zone?.name,
          existingReports,
        }),
      });
      if (!res.ok) throw new Error("Triage failed");
      const data = (await res.json()) as TriagePreview;
      setTriagePreview(data);
      setSosPeople(data.people);
      if (data.urgency === "critical") {
        setSosLifeThreat(true);
      }
    } catch {
      setSosFeedback("Could not read message automatically. Submit the form directly.");
    } finally {
      setAnalyzingSos(false);
    }
  };

  const handleSosSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const message = sosMessage.trim();
    if (!message) return;

    const count = Math.max(1, Number(sosPeople) || 1);
    const shortTitle =
      triagePreview?.summary ||
      (message.length > 68 ? `${message.slice(0, 65)}...` : message);
    const extractedNeeds =
      triagePreview && triagePreview.needs.length > 0
        ? (triagePreview.needs as ("boat" | "evacuation" | "medical" | "food" | "water" | "shelter" | "power")[])
        : sosLifeThreat
        ? (["boat", "evacuation"] as const)
        : (["evacuation"] as const);

    actions.addReport({
      zoneId: sosZoneId,
      title: shortTitle,
      description: message,
      reporterName: "Citizen SOS (Demo)",
      reporterPhone: "Demo Local",
      source: "app",
      landmark: "Submitted via SOS form",
      peopleAffected: count,
      vulnerableCount:
        triagePreview?.vulnerablePeople ?? (sosLifeThreat ? Math.min(count, 2) : 0),
      needs: [...extractedNeeds],
      waterDepthCm: sosLifeThreat ? 140 : 85,
      immediateLifeThreat: sosLifeThreat,
      initialStatus: sosLifeThreat ? "verified" : "unverified",
    });

    const targetZone = state.zones.find((z) => z.id === sosZoneId);
    setSelectedZoneId(sosZoneId);
    setSosMessage("");
    setSosPeople(6);
    setSosLifeThreat(false);
    setTriagePreview(null);
    setSosFeedback(
      `Report added to ${targetZone?.name ?? sosZoneId} (${count} people). Scores and map updated.`
    );
    window.setTimeout(() => setSosFeedback(null), 5000);
  };

  const handleRecommend = () => {
    if (!selectedZone) return;
    const picks = pickAvailableUnitsForZone(selectedZone, state.resources);
    setSuggestedZoneId(selectedZone.id);
    setSuggestedUnits(picks);
    setRecActionMode("none");
    setRecReason("");
    setNoUnitsMsg(
      picks.length === 0
        ? "No matching free units available right now. Busy units are never assigned."
        : null
    );
  };

  const handleAddUnitToEdit = () => {
    if (!selectedZone || !swapResourceId) return;
    if (suggestedUnits.some((u) => u.resource.id === swapResourceId)) return;
    const res = freeResources.find((r) => r.id === swapResourceId);
    if (!res) return;
    const distanceKm = haversineDistanceKm(res.location, selectedZone.center);
    const speedKmh = res.type === "boat" ? 18 : res.type === "ambulance" ? 28 : 24;
    const etaMinutes = Math.max(6, Math.round((distanceKm / speedKmh) * 60 + 3));
    setSuggestedUnits((prev) => [...prev, { resource: res, distanceKm, etaMinutes }]);
    setSwapResourceId("");
  };

  const handleRemoveUnitFromEdit = (id: string) => {
    setSuggestedUnits((prev) => prev.filter((u) => u.resource.id !== id));
  };

  const handleReject = () => {
    if (!selectedZone) return;
    actions.rejectRecommendation(
      selectedZone.id,
      suggestedUnits.map((u) => u.resource.id),
      recReason.trim() || "Officer declined recommended units."
    );
    setSuggestedUnits([]);
    setRecActionMode("none");
    setRecReason("");
    setNoUnitsMsg("Recommendation rejected and recorded in duty log.");
  };

  const handleApprove = () => {
    if (!selectedZone || suggestedUnits.length === 0) return;

    const availablePicks = suggestedUnits.filter((pick) =>
      state.resources.some(
        (r) => r.id === pick.resource.id && r.status === "available"
      )
    );
    if (availablePicks.length === 0) {
      setNoUnitsMsg("Selected units are now busy. Recommend again.");
      setSuggestedUnits([]);
      return;
    }

    const ids = availablePicks.map((p) => p.resource.id);
    const names = availablePicks.map((p) => p.resource.name);
    actions.approveZoneDispatch(
      selectedZone.id,
      ids,
      recReason.trim() ||
        `Officer sent ${availablePicks.length} free unit(s) to ${selectedZone.name}.`
    );

    setSimulatedAlertBanner({
      id: `A-${String(state.alerts.length + 1).padStart(2, "0")}`,
      zoneName: selectedZone.name,
      units: names,
      timestamp: new Date().toISOString(),
    });
    setSuggestedUnits([]);
    setRecActionMode("none");
    setRecReason("");
    setNoUnitsMsg(null);
  };

  const elapsedSessionMinutes = Math.max(
    0,
    Math.floor((nowMs - sessionStartRef.current) / 60_000)
  );

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-canvas text-ink">
      {/* Compact Duty Board Header */}
      <header className="sticky top-0 z-30 w-full border-b border-rule bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 className="font-display text-xl font-bold leading-none tracking-tight text-ink">
              RescueMission
            </h1>
            <span className="text-xs text-muted">
              Indore flood duty board
            </span>
            <span className="hidden border-l border-rule pl-2.5 text-xs text-muted sm:inline">
              Simulated exercise · no real dispatch
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Inline plain tally (no stat-card grid) */}
            <p className="hidden items-center gap-2 text-xs tabular-nums text-muted xl:flex">
              <span>
                <strong className="font-display text-sm font-bold text-critical">
                  {summary.criticalZones}
                </strong>{" "}
                critical
              </span>
              <span className="text-rule">/</span>
              <span>
                <strong className="font-display text-sm font-bold text-ink">
                  {summary.peopleAffected}
                </strong>{" "}
                at risk
              </span>
              <span className="text-rule">/</span>
              <span>
                <strong className="font-display text-sm font-bold text-water">
                  {summary.availableUnits}
                </strong>{" "}
                free, {summary.busyUnits} busy
              </span>
              <span className="text-rule">/</span>
              <span>
                <strong className="font-display text-sm font-bold text-warning-ink">
                  {summary.unackedAlerts}
                </strong>{" "}
                unacked alerts
              </span>
            </p>

            {clockIST && (
              <span className="hidden font-display text-sm font-semibold tabular-nums text-ink sm:inline">
                {clockIST} IST
              </span>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => actions.simulateFloodWave()}
                className="inline-flex items-center gap-1.5 rounded-sm border border-water bg-water px-2.5 py-1.5 text-xs font-medium text-panel transition-colors hover:bg-[#245974]"
              >
                <Waves className="h-3.5 w-3.5" />
                Simulate flood
              </button>
              <button
                type="button"
                onClick={() => {
                  autoEscalatedRef.current.clear();
                  sessionStartRef.current = Date.now();
                  actions.resetDemoData();
                  setSelectedZoneId(null);
                  setSuggestedUnits([]);
                  setRecActionMode("none");
                  setRecReason("");
                  setSimulatedAlertBanner(null);
                  setSosFeedback(null);
                  setTriagePreview(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-canvas"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset demo
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Simulated Dispatch Alert Notice */}
      <AnimatePresence>
        {simulatedAlertBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="flex items-start justify-between gap-3 border-b border-warning bg-[#FDF5E1] px-4 py-2 text-xs text-ink sm:px-5"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning-ink" />
              <p>
                <strong>Simulated alert sent ({simulatedAlertBanner.id})</strong> for{" "}
                <strong>{simulatedAlertBanner.zoneName}</strong>. Units marked busy:{" "}
                {simulatedAlertBanner.units.join(", ")} at{" "}
                <span className="tabular-nums">
                  {formatTimeIST(simulatedAlertBanner.timestamp)} IST
                </span>
                . No real emergency services were contacted.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSimulatedAlertBanner(null)}
              className="rounded-sm p-0.5 text-ink hover:bg-canvas"
              aria-label="Dismiss notice"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary Workspace: Map fills most of the screen; Ranked Duty List left (below on mobile) */}
      <div className="flex flex-col border-b border-rule lg:h-[calc(100vh-49px)] lg:min-h-[580px] lg:flex-row">
        {/* LEFT: Ranked Duty List (order-2 on mobile so map sits on top) */}
        <aside
          aria-label="Ranked zone duty list"
          className="order-2 flex w-full shrink-0 flex-col border-t border-rule bg-panel lg:order-1 lg:w-[360px] lg:border-r lg:border-t-0 xl:w-[390px]"
        >
          <div className="flex items-center justify-between border-b border-rule px-3.5 py-2.5">
            <div>
              <h2 className="font-display text-base font-bold leading-tight text-ink">
                Duty priority list
              </h2>
              <p className="text-xs text-muted">
                Sorted by score / 100 · Bar tracks critical wait time
              </p>
            </div>
            <span className="font-display text-sm font-semibold tabular-nums text-muted">
              {state.zones.length} zones
            </span>
          </div>

          {/* Column captions (sentence case) */}
          <div className="grid grid-cols-[20px_minmax(0,1fr)_44px_48px] items-center gap-2 border-b border-rule bg-canvas px-3 py-1 text-[11px] font-medium text-muted sm:grid-cols-[26px_minmax(0,1fr)_54px_62px] sm:px-3.5">
            <span>#</span>
            <span>Zone &amp; status</span>
            <span className="text-right">Risk</span>
            <span className="text-right">Score</span>
          </div>

          <div className="flex-1 divide-y divide-rule overflow-y-auto">
            {state.zones.map((zone, idx) => {
              const p = PRIORITY_META[zone.severity];
              const isSelected = selectedZoneId === zone.id;
              const isCritical = zone.severity === "critical";
              const waitMinutes = zone.minutesWithoutHelp + elapsedSessionMinutes;
              const waitPct = Math.min(100, Math.max(12, Math.round((waitMinutes / 180) * 100)));
              const lastReportIso = lastReportByZone.get(zone.id);

              return (
                <motion.button
                  layout="position"
                  transition={{ duration: 0.22 }}
                  key={zone.id}
                  type="button"
                  onClick={() => setSelectedZoneId(zone.id)}
                  className={`relative grid w-full min-w-0 grid-cols-[20px_minmax(0,1fr)_44px_48px] items-start gap-2 px-3 py-2.5 text-left transition-colors sm:grid-cols-[26px_minmax(0,1fr)_54px_62px] sm:px-3.5 ${
                    isSelected
                      ? "bg-[#EBF3F7]"
                      : "bg-panel hover:bg-[#F5F8F9]"
                  }`}
                >
                  {/* Selected indicator rule */}
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[3px] bg-water"
                    />
                  )}

                  {/* Rank */}
                  <span className="font-display text-lg font-bold leading-none tabular-nums text-ink">
                    {idx + 1}
                  </span>

                  {/* Zone name + status + last report */}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-display text-[17px] font-semibold leading-tight text-ink">
                        {zone.name}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span
                        className={`rounded-sm border px-1.5 py-[1px] text-[11px] font-semibold leading-tight ${p.badgeClass}`}
                      >
                        {p.label}
                      </span>
                      {zone.isSilentZone && (
                        <span className="rounded-sm border border-warning bg-[#FDF5E1] px-1.5 py-[1px] text-[11px] font-semibold leading-tight text-warning-ink">
                          Check now
                        </span>
                      )}
                      {zone.hasConfirmedLifeThreat && (
                        <span className="text-[11px] font-semibold text-critical">
                          Life threat
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums text-muted">
                      <span>
                        Last report:{" "}
                        {lastReportIso ? formatRelativeTime(lastReportIso) : "none"}
                      </span>
                      {isCritical && (
                        <span className="font-semibold text-critical">
                          Waiting {waitMinutes}m
                        </span>
                      )}
                    </div>
                  </div>

                  {/* People at risk */}
                  <div className="text-right tabular-nums">
                    <div className="font-display text-base font-bold leading-none text-ink">
                      {zone.estimatedPeopleAffected}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">people</div>
                  </div>

                  {/* Score */}
                  <div className="text-right tabular-nums">
                    <div
                      className="font-display text-xl font-bold leading-none"
                      style={{ color: p.textHex }}
                    >
                      {zone.score}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">/ 100</div>
                  </div>

                  {/* Signature Element: waiting-time bar on every Critical zone row */}
                  {isCritical && (
                    <div
                      className="col-span-4 mt-1 h-[5px] w-full overflow-hidden rounded-[2px] bg-canvas"
                      title={`Waiting ${waitMinutes} minutes without help (bar fills to 180m)`}
                    >
                      <motion.div
                        initial={false}
                        animate={{ width: `${waitPct}%` }}
                        transition={{ duration: 0.35 }}
                        className="h-full border-r-2 border-[#7E1616] bg-critical"
                      />
                    </div>
                  )}
                </motion.button>
              );
            })}
          </div>
        </aside>

        {/* CENTER / RIGHT: Light Survey Map fills most of the screen */}
        <main
          aria-label="Indore flood survey map"
          className="order-1 min-w-0 flex-1 lg:order-2 lg:h-full"
        >
          <RescueMap
            zones={state.zones}
            reports={state.reports}
            resources={state.resources}
            selectedZoneId={selectedZoneId}
            onSelectZone={setSelectedZoneId}
            heightClassName="h-[340px] sm:h-[420px] lg:h-full"
          />
        </main>
      </div>

      {/* Lower Duty Strip: SOS intake + Alerts + Duty log */}
      <div className="mx-auto max-w-[1600px] space-y-4 px-3.5 py-4 sm:px-5">
        {/* SOS Intake Form */}
        <section className="rounded-sm border border-rule bg-panel p-3.5">
          <form
            onSubmit={handleSosSubmit}
            className="flex flex-col gap-2.5 xl:flex-row xl:items-center"
          >
            <div className="shrink-0">
              <h2 className="font-display text-base font-bold leading-tight text-ink">
                Log SOS report
              </h2>
              <p className="text-[11px] text-muted">Hindi, English or Hinglish</p>
            </div>

            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <select
                aria-label="Zone for SOS report"
                value={sosZoneId}
                onChange={(e) => setSosZoneId(e.target.value)}
                className="rounded-sm border border-rule bg-panel px-2.5 py-2 text-xs text-ink sm:w-56"
              >
                {state.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {shortZoneLabel(z.id)} — {z.name}
                  </option>
                ))}
              </select>

              <input
                required
                value={sosMessage}
                onChange={(e) => setSosMessage(e.target.value)}
                placeholder="Write SOS message (for example: 6 log chhat par phanse hain, 2 bacche)"
                className="flex-1 rounded-sm border border-rule bg-panel px-3 py-2 text-xs text-ink placeholder:text-muted"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-muted">
                People
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={sosPeople}
                  onChange={(e) => setSosPeople(Number(e.target.value))}
                  className="w-16 rounded-sm border border-rule bg-panel px-2 py-2 text-xs tabular-nums text-ink"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-rule bg-canvas px-2.5 py-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={sosLifeThreat}
                  onChange={(e) => setSosLifeThreat(e.target.checked)}
                  className="h-3.5 w-3.5 accent-critical"
                />
                Verified life threat
              </label>

              <button
                type="button"
                disabled={analyzingSos || !sosMessage.trim()}
                onClick={handleAnalyzeSos}
                className="inline-flex items-center gap-1.5 rounded-sm border border-water bg-panel px-3 py-2 text-xs font-medium text-water transition-colors hover:bg-[#EBF3F7] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {analyzingSos && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Read message
              </button>

              <button
                type="submit"
                className="rounded-sm border border-ink bg-ink px-3.5 py-2 text-xs font-medium text-panel transition-colors hover:bg-[#223845]"
              >
                Add report to {shortZoneLabel(sosZoneId)}
              </button>
            </div>
          </form>

          {triagePreview && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rule bg-canvas px-3 py-2 text-xs text-ink">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                <span className="font-semibold">
                  Source: {triagePreview.mode === "gemini" ? "Gemini parser" : "Local rules"} ({triagePreview.language})
                </span>
                <span>People: <strong>{triagePreview.people}</strong></span>
                <span>Vulnerable: <strong>{triagePreview.vulnerablePeople}</strong></span>
                <span>
                  Urgency: <strong className="capitalize">{triagePreview.urgency}</strong>
                </span>
                <span>
                  Needs:{" "}
                  <strong>
                    {triagePreview.needs
                      .map((n) => NEED_LABELS[n as keyof typeof NEED_LABELS] ?? n)
                      .join(", ")}
                  </strong>
                </span>
                {triagePreview.possibleDuplicate.isDuplicate && (
                  <span className="rounded-sm border border-warning bg-[#FDF5E1] px-1.5 py-0.5 font-semibold text-warning-ink">
                    Possible duplicate of {triagePreview.possibleDuplicate.matchedReportId}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-muted">{triagePreview.note}</span>
            </div>
          )}

          {sosFeedback && (
            <p className="mt-2 text-xs font-medium text-water">{sosFeedback}</p>
          )}
        </section>

        {/* Alerts & Audit Log */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Active Alerts */}
          <section className="rounded-sm border border-rule bg-panel xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-3.5 py-2.5">
              <h2 className="font-display text-base font-bold text-ink">
                Authority alerts ({state.alerts.length})
              </h2>
              <span className="text-xs text-muted">
                Unacknowledged session alerts escalate after 30 seconds
              </span>
            </div>
            <div className="max-h-[320px] divide-y divide-rule overflow-y-auto">
              {state.alerts.slice(0, 10).map((alert) => {
                const createdMs = new Date(alert.createdAt).getTime();
                const isSessionAlert = createdMs >= sessionStartRef.current - 2000;
                const elapsedSec = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
                const remainingSec = Math.max(0, 30 - elapsedSec);
                const isUnacked =
                  alert.status === "delivered" || alert.status === "pending";
                const isEscalated = alert.status === "escalated";

                return (
                  <div
                    key={alert.id}
                    className={`flex flex-col justify-between gap-2 px-3.5 py-2.5 text-xs sm:flex-row sm:items-start ${
                      isEscalated ? "border-l-[3px] border-l-critical bg-[#FBEAEA]" : ""
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                        <span className="font-semibold text-ink">
                          {alert.id} · {shortZoneLabel(alert.zoneId)}
                        </span>
                        <span
                          className={`rounded-sm border px-1.5 py-[1px] font-semibold ${
                            alert.status === "acknowledged"
                              ? "border-rule bg-canvas text-muted"
                              : isEscalated
                              ? "border-critical bg-critical text-panel"
                              : "border-warning bg-[#FDF5E1] text-warning-ink"
                          }`}
                        >
                          {alert.status === "acknowledged"
                            ? "Acknowledged"
                            : isEscalated
                            ? `Escalated L${alert.escalationLevel}`
                            : alert.status === "pending"
                            ? "Pending"
                            : "Delivered"}
                        </span>
                        {isUnacked && isSessionAlert && remainingSec > 0 && (
                          <span className="font-semibold text-warning-ink">
                            Escalates in {remainingSec}s
                          </span>
                        )}
                        <span className="text-muted">
                          {formatTimeIST(alert.createdAt)} IST
                        </span>
                      </div>
                      <p className="font-semibold text-ink">{alert.title}</p>
                      <p className="text-muted">{alert.message}</p>
                      {alert.acknowledgedBy && (
                        <p className="text-[11px] text-water">
                          Acknowledged by {alert.acknowledgedBy}
                        </p>
                      )}
                    </div>

                    {alert.status !== "acknowledged" && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => actions.acknowledgeAlert(alert.id)}
                          className="rounded-sm border border-water bg-water px-2.5 py-1 text-xs font-medium text-panel hover:bg-[#245974]"
                        >
                          Acknowledge alert
                        </button>
                        {!isEscalated && (
                          <button
                            type="button"
                            onClick={() => actions.escalateAlert(alert.id)}
                            className="rounded-sm border border-rule bg-panel px-2 py-1 text-xs font-medium text-ink hover:bg-canvas"
                          >
                            Escalate now
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Duty / Audit Log */}
          <section className="rounded-sm border border-rule bg-panel xl:col-span-5">
            <div className="flex items-center justify-between border-b border-rule px-3.5 py-2.5">
              <h2 className="font-display text-base font-bold text-ink">
                Duty log ({state.auditLog.length})
              </h2>
              <span className="text-xs text-muted">IST</span>
            </div>
            <div className="max-h-[320px] divide-y divide-rule overflow-y-auto">
              {state.auditLog.map((entry) => (
                <div key={entry.id} className="px-3.5 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-muted">
                    <span className="rounded-sm border border-rule bg-canvas px-1.5 py-[1px] font-medium capitalize text-ink">
                      {entry.category}
                    </span>
                    <span>{formatTimeIST(entry.timestamp)} IST</span>
                  </div>
                  <p className="mt-1 font-semibold text-ink">{entry.action}</p>
                  <p className="text-muted">{entry.details}</p>
                  <p className="text-[11px] text-muted">By {entry.actor}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs text-muted">
          <span>
            RescueMission · Simulated Indore district flood exercise · Saved in browser
            localStorage · No real services contacted.
          </span>
          <span>
            Map data &copy;{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="text-water underline hover:text-ink"
            >
              OpenStreetMap
            </a>
          </span>
        </footer>
      </div>

      {/* Zone Details Side Sheet (motion only on user open / close / switch) */}
      <AnimatePresence>
        {selectedZone && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setSelectedZoneId(null)}
              className="fixed inset-0 z-40 bg-[#14232B]/25"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label={`Details for ${selectedZone.name}`}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.22, ease: "easeOut" }}
              className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[460px] flex-col border-l border-ink bg-panel"
            >
              {/* Side sheet header */}
              <div className="border-b border-rule bg-panel px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-display font-bold tabular-nums text-muted">
                        {shortZoneLabel(selectedZone.id)} · {selectedZone.wardRange}
                      </span>
                      <span
                        className={`rounded-sm border px-1.5 py-[1px] text-xs font-semibold ${
                          PRIORITY_META[selectedZone.severity].badgeClass
                        }`}
                      >
                        {PRIORITY_META[selectedZone.severity].label}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-bold leading-tight text-ink">
                      {selectedZone.name}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs tabular-nums text-muted">
                      <MapPin className="h-3.5 w-3.5" />
                      {selectedZone.center.lat.toFixed(4)}°N,{" "}
                      {selectedZone.center.lng.toFixed(4)}°E
                    </p>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="text-right tabular-nums">
                      <div
                        className="font-display text-3xl font-bold leading-none"
                        style={{ color: PRIORITY_META[selectedZone.severity].textHex }}
                      >
                        {selectedZone.score}
                      </div>
                      <div className="text-xs text-muted">/ 100</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedZoneId(null)}
                      aria-label="Close zone details"
                      className="rounded-sm border border-rule p-1.5 text-ink hover:bg-canvas"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Compact tabular key metrics */}
                <dl className="mt-3 grid grid-cols-3 divide-x divide-rule border border-rule bg-canvas text-xs tabular-nums">
                  <div className="px-2.5 py-2">
                    <dt className="text-muted">People at risk</dt>
                    <dd className="font-display text-lg font-bold text-ink">
                      {selectedZone.estimatedPeopleAffected}
                    </dd>
                    <dd className="text-[11px] text-muted">
                      {selectedZone.estimatedVulnerable} vulnerable
                    </dd>
                  </div>
                  <div className="px-2.5 py-2">
                    <dt className="text-muted">Rain</dt>
                    <dd className="font-display text-lg font-bold text-ink">
                      {selectedZone.rainfallMmPerHr} mm/h
                    </dd>
                    <dd className="text-[11px] capitalize text-muted">
                      {selectedZone.forecastTrend}
                    </dd>
                  </div>
                  <div className="px-2.5 py-2">
                    <dt className="text-muted">Wait time</dt>
                    <dd
                      className={`font-display text-lg font-bold ${
                        selectedZone.severity === "critical" ? "text-critical" : "text-ink"
                      }`}
                    >
                      {selectedZone.minutesWithoutHelp + elapsedSessionMinutes} min
                    </dd>
                    <dd className="text-[11px] capitalize text-muted">
                      {selectedZone.accessDifficulty} access
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Scrollable details body */}
              <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
                {/* Verified life-threat rule notice */}
                {selectedZone.hasConfirmedLifeThreat && (
                  <div className="border-l-[3px] border-critical bg-[#FBEAEA] px-3 py-2 text-xs text-ink">
                    <p className="font-semibold text-critical">
                      Marked Critical due to verified life-threatening report
                    </p>
                    <p className="mt-0.5 tabular-nums text-muted">
                      {selectedZone.scoreBreakdown.overrideApplied
                        ? `Weighted total was ${Object.values(
                            selectedZone.scoreBreakdown.weightedContributions
                          )
                            .reduce((a, b) => a + b, 0)
                            .toFixed(1)}; escalated to ${selectedZone.score} per rule.`
                        : "Verified life-threatening report confirms Critical priority."}
                    </p>
                  </div>
                )}

                {/* Silent zone Check now action */}
                {selectedZone.isSilentZone && (
                  <div className="space-y-2 border-l-[3px] border-warning bg-[#FDF5E1] px-3 py-2.5 text-xs text-ink">
                    <p className="font-semibold text-warning-ink">
                      Silent zone — verification needed
                    </p>
                    <p className="text-ink">{selectedZone.silentZoneReason}</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => actions.flagSilentZoneCheck(selectedZone.id)}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-warning bg-warning px-2.5 py-1 text-xs font-semibold text-ink hover:bg-[#d89613]"
                      >
                        <Radio className="h-3.5 w-3.5" />
                        Check {shortZoneLabel(selectedZone.id)} now
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          actions.markSilentZoneVerified(
                            selectedZone.id,
                            "Patrol verified silent zone via radio."
                          )
                        }
                        className="rounded-sm border border-rule bg-panel px-2.5 py-1 text-xs font-medium text-ink hover:bg-canvas"
                      >
                        Mark verified
                      </button>
                    </div>
                  </div>
                )}

                {/* Dispatch section */}
                <section className="space-y-2.5 border border-rule p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">
                        Dispatch units
                      </h3>
                      <p className="text-xs tabular-nums text-muted">
                        {summary.availableUnits} free units available
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRecommend}
                      className="rounded-sm border border-water bg-water px-2.5 py-1.5 text-xs font-medium text-panel hover:bg-[#245974]"
                    >
                      Recommend units for {shortZoneLabel(selectedZone.id)}
                    </button>
                  </div>

                  {noUnitsMsg && (
                    <p className="border-l-2 border-warning bg-[#FDF5E1] px-2.5 py-1.5 text-xs text-ink">
                      {noUnitsMsg}
                    </p>
                  )}

                  {suggestedUnits.length > 0 && (
                    <div className="space-y-2 border-t border-rule pt-2.5">
                      <ul className="divide-y divide-rule border border-rule">
                        {suggestedUnits.map((pick) => (
                          <li
                            key={pick.resource.id}
                            className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-ink">
                                {pick.resource.name}
                              </p>
                              <p className="tabular-nums text-muted">
                                {RESOURCE_TYPE_LABELS[pick.resource.type]} ·{" "}
                                {pick.distanceKm} km · ETA {pick.etaMinutes} min · Free
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span className="font-display text-xs font-semibold text-muted">
                                {pick.resource.callsign}
                              </span>
                              {recActionMode === "edit" && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveUnitFromEdit(pick.resource.id)}
                                  aria-label={`Remove ${pick.resource.name}`}
                                  className="rounded-sm border border-rule p-0.5 text-critical hover:bg-[#FBEAEA]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>

                      {recActionMode === "edit" && (
                        <div className="space-y-2 border border-rule bg-canvas p-2.5">
                          <div className="flex gap-1.5">
                            <select
                              aria-label="Add another free unit"
                              value={swapResourceId}
                              onChange={(e) => setSwapResourceId(e.target.value)}
                              className="flex-1 rounded-sm border border-rule bg-panel px-2 py-1.5 text-xs text-ink"
                            >
                              <option value="">Select another free unit</option>
                              {freeResources
                                .filter(
                                  (u) =>
                                    !suggestedUnits.some((s) => s.resource.id === u.id)
                                )
                                .map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.name} ({RESOURCE_TYPE_LABELS[u.type]})
                                  </option>
                                ))}
                            </select>
                            <button
                              type="button"
                              disabled={!swapResourceId}
                              onClick={handleAddUnitToEdit}
                              className="rounded-sm border border-ink bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-45"
                            >
                              Add unit
                            </button>
                          </div>
                          <input
                            value={recReason}
                            onChange={(e) => setRecReason(e.target.value)}
                            placeholder="Reason for changing recommended units"
                            className="w-full rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs text-ink"
                          />
                        </div>
                      )}

                      {recActionMode === "reject" && (
                        <div className="space-y-2 border border-critical bg-[#FBEAEA] p-2.5">
                          <input
                            value={recReason}
                            onChange={(e) => setRecReason(e.target.value)}
                            placeholder="Reason for rejecting this recommendation"
                            className="w-full rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs text-ink"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setRecActionMode("none")}
                              className="rounded-sm border border-rule bg-panel px-2.5 py-1 text-xs text-ink"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleReject}
                              className="rounded-sm border border-critical bg-critical px-2.5 py-1 text-xs font-medium text-panel"
                            >
                              Reject recommendation
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={handleApprove}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-ink bg-ink px-3 py-2 text-xs font-semibold text-panel hover:bg-[#223845]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {summarizeDispatchLabel(selectedZone, suggestedUnits)}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRecActionMode((m) => (m === "edit" ? "none" : "edit"))
                          }
                          className="inline-flex items-center gap-1 rounded-sm border border-rule bg-panel px-2.5 py-2 text-xs font-medium text-ink hover:bg-canvas"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit units
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRecActionMode((m) => (m === "reject" ? "none" : "reject"))
                          }
                          className="rounded-sm border border-rule bg-panel px-2.5 py-2 text-xs font-medium text-critical hover:bg-[#FBEAEA]"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}

                  {assignedToSelectedZone.length > 0 && (
                    <div className="border-t border-rule pt-2">
                      <p className="mb-1 text-xs font-semibold text-ink">
                        Assigned to {shortZoneLabel(selectedZone.id)}
                      </p>
                      <ul className="space-y-1 text-xs">
                        {assignedToSelectedZone.map((u) => (
                          <li
                            key={u.id}
                            className="flex items-center justify-between text-muted"
                          >
                            <span className="truncate text-ink">{u.name}</span>
                            <span className="capitalize">
                              {u.status.replace("_", " ")}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>

                {/* Score Breakdown */}
                <section className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-display text-base font-bold text-ink">
                      Score breakdown
                    </h3>
                    <span className="text-xs tabular-nums text-muted">Out of 100</span>
                  </div>
                  <div className="space-y-2">
                    {(Object.keys(SCORING_WEIGHTS) as (keyof ZoneScoringFactors)[]).map(
                      (key) => {
                        const maxPts = Math.round(SCORING_WEIGHTS[key] * 100);
                        const contrib =
                          selectedZone.scoreBreakdown.weightedContributions[key];
                        const pct = Math.min(100, (contrib / maxPts) * 100);
                        return (
                          <div key={key} className="space-y-1">
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span className="text-ink">{FACTOR_LABELS[key]}</span>
                              <span className="text-muted">
                                <strong className="text-ink">
                                  {contrib.toFixed(1)}
                                </strong>{" "}
                                / {maxPts}
                              </span>
                            </div>
                            <div className="h-[5px] w-full bg-canvas">
                              <div
                                className="h-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor:
                                    PRIORITY_META[selectedZone.severity].barHex,
                                }}
                              />
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                </section>

                {/* Score reasons */}
                <section className="space-y-1.5 border-t border-rule pt-3">
                  <h3 className="font-display text-base font-bold text-ink">
                    Score reasons
                  </h3>
                  <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink">
                    {selectedZone.scoreBreakdown.reasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                </section>

                {/* Reports inside zone */}
                <section className="space-y-2 border-t border-rule pt-3">
                  <h3 className="font-display text-base font-bold text-ink">
                    Reports in {shortZoneLabel(selectedZone.id)} (
                    {selectedZoneReports.length})
                  </h3>
                  <div className="divide-y divide-rule border border-rule">
                    {selectedZoneReports.map((r) => (
                      <div key={r.id} className="space-y-1 p-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                          <span className="font-display font-semibold text-muted">
                            {r.id} · {r.source} · {formatRelativeTime(r.createdAt)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {r.immediateLifeThreat && (
                              <span className="rounded-sm border border-critical bg-[#FBEAEA] px-1.5 py-[1px] text-[11px] font-semibold text-critical">
                                Life threat
                              </span>
                            )}
                            {r.status !== "verified" ? (
                              <button
                                type="button"
                                onClick={() =>
                                  actions.setReportStatus(
                                    r.id,
                                    "verified",
                                    "Verified from zone details sheet."
                                  )
                                }
                                className="rounded-sm border border-water px-1.5 py-[1px] text-[11px] font-medium text-water hover:bg-[#EBF3F7]"
                              >
                                Verify report
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  actions.setReportStatus(
                                    r.id,
                                    "unverified",
                                    "Marked unverified for re-check."
                                  )
                                }
                                className="rounded-sm border border-rule bg-canvas px-1.5 py-[1px] text-[11px] text-ink hover:bg-[#DCE4E8]"
                              >
                                Verified
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="font-semibold text-ink">{r.title}</p>
                        <p className="tabular-nums text-muted">
                          {r.peopleAffected} people · {r.vulnerableCount} vulnerable ·{" "}
                          {r.needs.map((n) => NEED_LABELS[n]).join(", ")}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
