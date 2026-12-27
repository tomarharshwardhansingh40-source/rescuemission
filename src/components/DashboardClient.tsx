"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowUpCircle,
  BellRing,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  CloudRain,
  Edit3,
  Loader2,
  MapPin,
  Radio,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
  Truck,
  Users,
  Waves,
  X,
} from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { haversineDistanceKm } from "@/lib/allocation";
import { FACTOR_LABELS, SCORING_WEIGHTS } from "@/lib/scoring";
import {
  NEED_LABELS,
  RESOURCE_STATUS_STYLES,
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

const DARK_SEVERITY_STYLES: Record<
  SeverityLevel,
  { label: string; badge: string; bar: string; hex: string; glow: string }
> = {
  critical: {
    label: "Critical",
    badge: "bg-red-500/15 text-red-300 border-red-400/40",
    bar: "linear-gradient(90deg, #ef4444, #f87171)",
    hex: "#f87171",
    glow: "shadow-[0_0_18px_rgba(239,68,68,0.28)]",
  },
  high: {
    label: "High",
    badge: "bg-orange-500/15 text-orange-300 border-orange-400/40",
    bar: "linear-gradient(90deg, #f97316, #fb923c)",
    hex: "#fb923c",
    glow: "",
  },
  moderate: {
    label: "Moderate",
    badge: "bg-yellow-500/15 text-yellow-200 border-yellow-400/40",
    bar: "linear-gradient(90deg, #eab308, #facc15)",
    hex: "#facc15",
    glow: "",
  },
  low: {
    label: "Low",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-400/40",
    bar: "linear-gradient(90deg, #10b981, #4ade80)",
    hex: "#4ade80",
    glow: "",
  },
};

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
 * Pure local rule-based recommender:
 * strictly filters to `status === "available"` so busy units are NEVER assigned.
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
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(
    state.zones[0]?.id ?? null
  );

  // Live clock & 30s escalation ticker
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

  // Automatically escalate unacknowledged alerts after 30 seconds
  useEffect(() => {
    for (const alert of state.alerts) {
      if (
        (alert.status === "delivered" || alert.status === "pending") &&
        !autoEscalatedRef.current.has(alert.id)
      ) {
        const createdMs = new Date(alert.createdAt).getTime();
        // Auto-escalate session-created alerts after 30s without spamming historical seed alerts
        if (createdMs >= sessionStartRef.current - 2000 && nowMs - createdMs >= 30_000) {
          autoEscalatedRef.current.add(alert.id);
          actions.escalateAlert(alert.id);
        }
      }
    }
  }, [nowMs, state.alerts, actions]);

  // Step 1: Inline SOS Form state
  const [sosMessage, setSosMessage] = useState("");
  const [sosZoneId, setSosZoneId] = useState(state.zones[0]?.id ?? "Z-01");
  const [sosPeople, setSosPeople] = useState(6);
  const [sosLifeThreat, setSosLifeThreat] = useState(false);
  const [sosFeedback, setSosFeedback] = useState<string | null>(null);
  const [analyzingSos, setAnalyzingSos] = useState(false);
  const [triagePreview, setTriagePreview] = useState<TriagePreview | null>(null);

  // Step 2 & 3: Local Recommend + Edit / Reject / Approve flow per zone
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

  // Ensure a valid zone is always shown in the details panel
  useEffect(() => {
    if (!selectedZoneId || !state.zones.some((z) => z.id === selectedZoneId)) {
      setSelectedZoneId(state.zones[0]?.id ?? null);
    }
  }, [selectedZoneId, state.zones]);

  // Clear pending suggestion preview when switching zones
  useEffect(() => {
    if (suggestedZoneId !== selectedZoneId) {
      setSuggestedUnits([]);
      setNoUnitsMsg(null);
      setRecActionMode("none");
      setRecReason("");
    }
  }, [selectedZoneId, suggestedZoneId]);

  const selectedZone = useMemo(
    () => state.zones.find((z) => z.id === selectedZoneId) ?? state.zones[0] ?? null,
    [state.zones, selectedZoneId]
  );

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
      setSosFeedback("AI parse unavailable — you can submit the SOS form directly.");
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
      `Added SOS to ${targetZone?.name ?? sosZoneId} (${count} people). Scores & map updated.`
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
        ? "No matching available units right now (busy units are never assigned)."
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
      recReason.trim() || "Officer declined recommended allocation."
    );
    setSuggestedUnits([]);
    setRecActionMode("none");
    setRecReason("");
    setNoUnitsMsg("Recommendation rejected and logged to Audit Trail. No units assigned.");
  };

  const handleApprove = () => {
    if (!selectedZone || suggestedUnits.length === 0) return;

    const availablePicks = suggestedUnits.filter((pick) =>
      state.resources.some(
        (r) => r.id === pick.resource.id && r.status === "available"
      )
    );
    if (availablePicks.length === 0) {
      setNoUnitsMsg("Those units are no longer available. Recommend again.");
      setSuggestedUnits([]);
      return;
    }

    const ids = availablePicks.map((p) => p.resource.id);
    const names = availablePicks.map((p) => p.resource.name);
    actions.approveZoneDispatch(
      selectedZone.id,
      ids,
      recReason.trim() ||
        `Officer approved ${availablePicks.length} free unit(s) for ${selectedZone.name}.`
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

  return (
    <div className="mission-canvas min-h-screen text-slate-100">
      {/* Glass Command Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-slate-950/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1540px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-cyan-600 text-slate-950 shadow-[0_0_24px_rgba(56,189,248,0.4)]">
              <Activity className="h-5 w-5 stroke-[2.6]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="bg-gradient-to-r from-white via-slate-100 to-sky-200 bg-clip-text text-base font-bold tracking-tight text-transparent sm:text-lg">
                  RescueMission
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  Live Sim
                </span>
                <span className="hidden rounded-full border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300 sm:inline-flex">
                  Simulated Data
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Indore District, India · Flood Mission Control · Gemini HI/EN/Hinglish
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {clockIST && (
              <div className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 font-mono text-xs text-slate-300 sm:inline-flex">
                <Radio className="h-3.5 w-3.5 text-sky-400" />
                <span>{clockIST}</span>
                <span className="text-[10px] text-slate-500">IST</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => actions.simulateFloodWave()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25 hover:text-white"
              title="Trigger a simulated rainfall & SOS surge wave"
            >
              <Waves className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Simulate flood</span>
              <span className="sm:hidden">Flood</span>
            </button>
            <button
              type="button"
              onClick={() => {
                autoEscalatedRef.current.clear();
                sessionStartRef.current = Date.now();
                actions.resetDemoData();
                setSuggestedUnits([]);
                setRecActionMode("none");
                setRecReason("");
                setSimulatedAlertBanner(null);
                setSosFeedback(null);
                setTriagePreview(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
              <span className="sm:hidden">Reset</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1540px] space-y-4 px-3.5 py-4 sm:px-6 sm:py-5">
        {/* Live Mission Control Stats Bar */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 sm:gap-3"
        >
          <StatTile
            label="Critical Zones"
            value={summary.criticalZones}
            sub={`of ${state.zones.length} sectors`}
            tone="red"
            pulse={summary.criticalZones > 0}
            icon={<ShieldAlert className="h-4 w-4" />}
          />
          <StatTile
            label="People Affected"
            value={summary.peopleAffected}
            sub="active reports"
            tone="sky"
            icon={<Users className="h-4 w-4" />}
          />
          <StatTile
            label="Active Reports"
            value={summary.activeReports}
            sub={`${state.reports.length} total logged`}
            tone="slate"
            icon={<Activity className="h-4 w-4" />}
          />
          <StatTile
            label="Units Available"
            value={summary.availableUnits}
            sub="ready to deploy"
            tone="emerald"
            icon={<Truck className="h-4 w-4" />}
          />
          <StatTile
            label="Units Busy"
            value={summary.busyUnits}
            sub="en route / deployed"
            tone="indigo"
            icon={<Radio className="h-4 w-4" />}
          />
          <StatTile
            label="Open Alerts"
            value={summary.unackedAlerts}
            sub="unacknowledged"
            tone="amber"
            pulse={summary.unackedAlerts > 0}
            icon={<BellRing className="h-4 w-4" />}
          />
        </motion.section>

        {/* SIMULATED Alert Banner after Approval */}
        <AnimatePresence>
          {simulatedAlertBanner && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.99 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="flex items-start justify-between gap-3 rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-500/20 via-amber-500/12 to-transparent px-4 py-3 text-xs text-amber-100 shadow-[0_0_28px_rgba(245,158,11,0.18)] backdrop-blur-xl"
            >
              <div className="flex items-start gap-2.5">
                <BellRing className="mt-0.5 h-4 w-4 shrink-0 animate-bounce text-amber-300" />
                <div>
                  <p className="font-bold tracking-wide text-amber-200">
                    SIMULATED ALERT SENT TO AUTHORITIES ({simulatedAlertBanner.id})
                  </p>
                  <p className="mt-0.5 leading-relaxed text-amber-100/90">
                    Zone: <strong>{simulatedAlertBanner.zoneName}</strong> · Units marked busy:{" "}
                    <strong>{simulatedAlertBanner.units.join(", ")}</strong> ·{" "}
                    {formatTimeIST(simulatedAlertBanner.timestamp)} IST.{" "}
                    <span className="underline decoration-amber-300/60">
                      No real services contacted.
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSimulatedAlertBanner(null)}
                className="rounded-lg p-1 text-amber-200 transition hover:bg-amber-400/20"
                aria-label="Dismiss alert banner"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* STEP 1: Glass SOS Intake Bar */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="glass-panel rounded-2xl p-3.5 sm:p-4"
        >
          <form
            onSubmit={handleSosSubmit}
            className="flex flex-col gap-2.5 xl:flex-row xl:items-center"
          >
            <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-white">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-rose-600 font-mono text-[10px] font-bold text-white shadow-[0_0_12px_rgba(239,68,68,0.5)]">
                1
              </span>
              SOS Intake
            </div>

            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <select
                aria-label="Select zone for SOS"
                value={sosZoneId}
                onChange={(e) => setSosZoneId(e.target.value)}
                className="rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none sm:w-56"
              >
                {state.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.id} — {z.name}
                  </option>
                ))}
              </select>

              <input
                required
                value={sosMessage}
                onChange={(e) => setSosMessage(e.target.value)}
                placeholder="Type SOS in English, Hindi or Hinglish (e.g. '6 log chhat par phanse hain, 2 bacche, paani badh raha')"
                className="flex-1 rounded-xl border border-white/10 bg-slate-950/80 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                People
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={sosPeople}
                  onChange={(e) => setSosPeople(Number(e.target.value))}
                  className="w-16 rounded-xl border border-white/10 bg-slate-950/80 px-2.5 py-2 font-mono text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-400/30 bg-red-500/10 px-2.5 py-2 text-[11px] font-medium text-red-200 transition hover:bg-red-500/15">
                <input
                  type="checkbox"
                  checked={sosLifeThreat}
                  onChange={(e) => setSosLifeThreat(e.target.checked)}
                  className="h-3.5 w-3.5 accent-red-500"
                />
                Verified life threat
              </label>

              <button
                type="button"
                disabled={analyzingSos || !sosMessage.trim()}
                onClick={handleAnalyzeSos}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                title="Parse Hindi, English, or Hinglish SOS with Gemini (falls back safely if unavailable)"
              >
                {analyzingSos ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI Parse
              </button>

              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(239,68,68,0.3)] transition hover:from-red-500 hover:to-rose-500 sm:flex-initial"
              >
                <Send className="h-3.5 w-3.5" />
                Submit SOS
              </button>
            </div>
          </form>

          <AnimatePresence>
            {triagePreview && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-sky-950/35 px-3 py-2 text-[11px] text-slate-200">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        triagePreview.mode === "gemini"
                          ? "bg-sky-400 text-slate-950"
                          : "bg-amber-400/25 text-amber-200"
                      }`}
                    >
                      {triagePreview.mode === "gemini" ? "Gemini" : "Fallback"} ·{" "}
                      {triagePreview.language}
                    </span>
                    <span>
                      People: <strong>{triagePreview.people}</strong>
                    </span>
                    <span>
                      Vulnerable: <strong>{triagePreview.vulnerablePeople}</strong>
                    </span>
                    <span>
                      Urgency:{" "}
                      <strong className="uppercase">{triagePreview.urgency}</strong>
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
                      <span className="rounded border border-purple-400/40 bg-purple-500/20 px-1.5 py-0.5 font-semibold text-purple-200">
                        Possible dup: {triagePreview.possibleDuplicate.matchedReportId}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">{triagePreview.note}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {sosFeedback && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-300"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {sosFeedback}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.section>

        {/* Main 3-Pane Mission Control Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT: Ranked Zones */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.1 }}
            className="glass-panel order-2 flex flex-col overflow-hidden rounded-2xl lg:order-1 lg:col-span-3"
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Priority Queue</h2>
                <p className="text-[11px] text-slate-400">Ranked out of 100</p>
              </div>
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                {state.zones.length} zones
              </span>
            </div>

            <div className="max-h-[420px] divide-y divide-white/[0.05] overflow-y-auto lg:max-h-[590px]">
              {state.zones.map((zone, idx) => {
                const st = DARK_SEVERITY_STYLES[zone.severity];
                const isSelected = selectedZone?.id === zone.id;
                const isCritical = zone.severity === "critical";
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setSelectedZoneId(zone.id)}
                    className={`relative flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                      isSelected ? "text-white" : "hover:bg-white/[0.03]"
                    }`}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="selectedZoneHighlight"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 bg-gradient-to-r from-sky-500/15 via-sky-500/8 to-transparent ring-1 ring-inset ring-sky-400/30"
                      />
                    )}

                    <div
                      className={`relative z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold text-slate-950 ${
                        isCritical ? "shadow-[0_0_16px_rgba(239,68,68,0.5)]" : ""
                      }`}
                      style={{ backgroundColor: st.hex }}
                    >
                      {idx + 1}
                    </div>

                    <div className="relative z-10 min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {zone.name}
                        </span>
                        <span className="font-mono text-sm font-bold text-white">
                          {zone.score}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-semibold uppercase ${st.badge}`}
                        >
                          {isCritical && (
                            <span className="relative flex h-1.5 w-1.5">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-80" />
                              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
                            </span>
                          )}
                          {st.label}
                        </span>
                        {zone.hasConfirmedLifeThreat && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-red-600/90 px-1.5 py-0.5 font-semibold text-white">
                            <ShieldAlert className="h-2.5 w-2.5" /> Life Threat
                          </span>
                        )}
                        {zone.isSilentZone && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 font-semibold text-amber-200 ring-1 ring-amber-400/40">
                            <TriangleAlert className="h-2.5 w-2.5" /> Check now
                          </span>
                        )}
                      </div>

                      <p className="line-clamp-1 text-[11px] text-slate-400">
                        {zone.scoreBreakdown.reasons[0]}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.section>

          {/* CENTER: Dark Tactical Leaflet Map */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, delay: 0.14 }}
            className="order-1 lg:order-2 lg:col-span-5"
          >
            <RescueMap
              zones={state.zones}
              reports={state.reports}
              resources={state.resources}
              selectedZoneId={selectedZone?.id ?? null}
              onSelectZone={setSelectedZoneId}
              heightClassName="h-[360px] sm:h-[460px] lg:h-[580px]"
            />
          </motion.section>

          {/* RIGHT: Zone Details + Recommend & Approve */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.18 }}
            className="glass-panel order-3 flex flex-col overflow-hidden rounded-2xl lg:col-span-4"
          >
            <AnimatePresence mode="wait">
              {selectedZone && (
                <motion.div
                  key={selectedZone.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="flex h-full flex-col"
                >
                  {/* Details Header */}
                  <div className="border-b border-white/[0.07] bg-slate-950/45 px-4 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-sky-400">
                            {selectedZone.id} · {selectedZone.wardRange}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              DARK_SEVERITY_STYLES[selectedZone.severity].badge
                            }`}
                          >
                            {selectedZone.severity === "critical" && (
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" />
                            )}
                            {DARK_SEVERITY_STYLES[selectedZone.severity].label}
                          </span>
                        </div>
                        <h2 className="mt-1 text-base font-bold text-white">
                          {selectedZone.name}
                        </h2>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                          <MapPin className="h-3 w-3" />
                          {selectedZone.center.lat.toFixed(4)}°N,{" "}
                          {selectedZone.center.lng.toFixed(4)}°E
                        </p>
                      </div>
                      <div
                        className={`rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-right ${
                          DARK_SEVERITY_STYLES[selectedZone.severity].glow
                        }`}
                      >
                        <div className="font-mono text-2xl font-bold leading-none text-white sm:text-3xl">
                          {selectedZone.score}
                        </div>
                        <div className="mt-1 text-[10px] font-medium uppercase text-slate-400">
                          / 100
                        </div>
                      </div>
                    </div>

                    {/* Quick Metrics */}
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-2.5 py-2">
                        <span className="flex items-center gap-1 text-[10px] text-slate-400">
                          <Users className="h-3 w-3 text-sky-400" /> Affected
                        </span>
                        <p className="mt-0.5 font-mono text-sm font-bold text-white">
                          {selectedZone.estimatedPeopleAffected}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {selectedZone.estimatedVulnerable} vuln.
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-2.5 py-2">
                        <span className="flex items-center gap-1 text-[10px] text-slate-400">
                          <CloudRain className="h-3 w-3 text-cyan-400" /> Rain
                        </span>
                        <p className="mt-0.5 font-mono text-sm font-bold text-white">
                          {selectedZone.rainfallMmPerHr}
                        </p>
                        <p className="text-[10px] capitalize text-slate-500">
                          mm/hr · {selectedZone.forecastTrend}
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-2.5 py-2">
                        <span className="flex items-center gap-1 text-[10px] text-slate-400">
                          <Clock className="h-3 w-3 text-amber-400" /> Wait
                        </span>
                        <p className="mt-0.5 font-mono text-sm font-bold text-white">
                          {selectedZone.minutesWithoutHelp}m
                        </p>
                        <p className="text-[10px] capitalize text-slate-500">
                          {selectedZone.accessDifficulty} access
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Scrollable Body */}
                  <div className="max-h-[480px] flex-1 space-y-4 overflow-y-auto p-4">
                    {/* STEP 2 & 3: Recommend Resources + Approve */}
                    <div className="space-y-2.5 rounded-xl border border-sky-400/25 bg-gradient-to-b from-sky-500/10 to-slate-950/30 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-sky-200">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-400 font-mono text-[10px] font-bold text-slate-950 shadow-[0_0_10px_rgba(56,189,248,0.5)]">
                            2
                          </span>
                          Dispatch ({summary.availableUnits} free)
                        </div>
                        <button
                          type="button"
                          onClick={handleRecommend}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 shadow-sm shadow-sky-400/30 transition hover:bg-sky-300"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Recommend resources
                        </button>
                      </div>

                      {noUnitsMsg && (
                        <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200">
                          {noUnitsMsg}
                        </p>
                      )}

                      <AnimatePresence>
                        {suggestedUnits.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            className="space-y-2"
                          >
                            {suggestedUnits.map((pick) => (
                              <div
                                key={pick.resource.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/75 px-2.5 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-white">
                                    {pick.resource.name}
                                  </p>
                                  <p className="text-[10px] text-slate-400">
                                    {RESOURCE_TYPE_LABELS[pick.resource.type]} ·{" "}
                                    {pick.distanceKm} km · ETA ~{pick.etaMinutes}m ·{" "}
                                    <span className="text-emerald-400">Available</span>
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {pick.resource.callsign}
                                  </span>
                                  {recActionMode === "edit" && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveUnitFromEdit(pick.resource.id)}
                                      className="rounded p-0.5 text-red-300 hover:bg-red-500/20"
                                      title="Remove unit"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}

                            {recActionMode === "edit" && (
                              <div className="space-y-2 rounded-lg border border-white/15 bg-slate-950/80 p-2.5">
                                <div className="flex gap-1.5">
                                  <select
                                    value={swapResourceId}
                                    onChange={(e) => setSwapResourceId(e.target.value)}
                                    className="flex-1 rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-100 focus:border-sky-400 focus:outline-none"
                                  >
                                    <option value="">+ Add another free unit...</option>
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
                                    className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 disabled:opacity-40"
                                  >
                                    Add
                                  </button>
                                </div>
                                <input
                                  value={recReason}
                                  onChange={(e) => setRecReason(e.target.value)}
                                  placeholder="Optional reason for edit (logged to audit)"
                                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                                />
                              </div>
                            )}

                            {recActionMode === "reject" && (
                              <div className="space-y-2 rounded-lg border border-red-400/30 bg-red-950/35 p-2.5">
                                <input
                                  value={recReason}
                                  onChange={(e) => setRecReason(e.target.value)}
                                  placeholder="Reason for rejecting recommendation..."
                                  className="w-full rounded-lg border border-red-400/25 bg-slate-950 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-red-400 focus:outline-none"
                                />
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setRecActionMode("none")}
                                    className="rounded-md px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleReject}
                                    className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-500"
                                  >
                                    Confirm Reject
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={handleApprove}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-3 py-2 text-xs font-bold text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.28)] transition hover:from-emerald-300 hover:to-teal-300"
                              >
                                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-950/20 font-mono text-[10px]">
                                  3
                                </span>
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRecActionMode((m) => (m === "edit" ? "none" : "edit"))
                                }
                                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                                  recActionMode === "edit"
                                    ? "border-sky-400 bg-sky-500/20 text-sky-200"
                                    : "border-white/15 bg-white/[0.05] text-slate-200 hover:bg-white/10"
                                }`}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRecActionMode((m) => (m === "reject" ? "none" : "reject"))
                                }
                                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                                  recActionMode === "reject"
                                    ? "border-red-400 bg-red-500/25 text-red-200"
                                    : "border-red-400/30 bg-red-500/10 text-red-200 hover:bg-red-500/20"
                                }`}
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {assignedToSelectedZone.length > 0 && (
                        <div className="border-t border-white/[0.07] pt-2">
                          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Busy Units Assigned ({assignedToSelectedZone.length})
                          </p>
                          <div className="space-y-1">
                            {assignedToSelectedZone.map((u) => (
                              <div
                                key={u.id}
                                className="flex items-center justify-between text-[11px] text-slate-300"
                              >
                                <span className="truncate">{u.name}</span>
                                <span
                                  className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                                    RESOURCE_STATUS_STYLES[u.status].className
                                  }`}
                                >
                                  {RESOURCE_STATUS_STYLES[u.status].label}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Verified Life-Threat Escalation Banner */}
                    {selectedZone.hasConfirmedLifeThreat && (
                      <div className="flex items-start gap-2 rounded-xl border border-red-400/35 bg-red-500/12 p-2.5 text-xs text-red-200">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-red-400" />
                        <div>
                          <p className="font-semibold">
                            Critical Rule Applied: Verified Life-Threatening Report
                          </p>
                          <p className="mt-0.5 text-[11px] text-red-300/90">
                            {selectedZone.scoreBreakdown.overrideApplied
                              ? `Weighted sum was ${Object.values(
                                  selectedZone.scoreBreakdown.weightedContributions
                                )
                                  .reduce((a, b) => a + b, 0)
                                  .toFixed(1)} → escalated to ${selectedZone.score} (Critical) per policy.`
                              : "Verified life-threatening report confirms Critical priority."}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Silent Zone Check Now Banner */}
                    {selectedZone.isSilentZone && (
                      <div className="space-y-2 rounded-xl border border-amber-400/40 bg-amber-500/12 p-3 text-xs text-amber-200">
                        <div className="flex items-start gap-2">
                          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-amber-400" />
                          <div>
                            <p className="font-semibold">Silent Zone — Check Now Flag</p>
                            <p className="mt-0.5 text-[11px] text-amber-300/90">
                              {selectedZone.silentZoneReason}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => actions.flagSilentZoneCheck(selectedZone.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
                          >
                            <Radio className="h-3 w-3" />
                            Check now
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              actions.markSilentZoneVerified(
                                selectedZone.id,
                                "Patrol verified silent zone via radio."
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300/40 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-white/10"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Mark verified
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Score Breakdown out of 100 */}
                    <div className="space-y-2.5">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Score Breakdown (out of 100)
                      </h3>
                      <div className="space-y-2">
                        {(Object.keys(SCORING_WEIGHTS) as (keyof ZoneScoringFactors)[]).map(
                          (key) => {
                            const maxPts = Math.round(SCORING_WEIGHTS[key] * 100);
                            const contrib =
                              selectedZone.scoreBreakdown.weightedContributions[key];
                            const pct = Math.min(100, (contrib / maxPts) * 100);
                            return (
                              <div key={key} className="space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-slate-300">
                                    {FACTOR_LABELS[key]}
                                  </span>
                                  <span className="font-mono text-slate-200">
                                    <strong>{contrib.toFixed(1)}</strong> / {maxPts}
                                  </span>
                                </div>
                                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${pct}%` }}
                                    transition={{ duration: 0.45, ease: "easeOut" }}
                                    className="h-full rounded-full"
                                    style={{
                                      background:
                                        DARK_SEVERITY_STYLES[selectedZone.severity].bar,
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>

                    {/* Score Reasons */}
                    <div className="space-y-1.5 rounded-xl border border-white/[0.07] bg-slate-950/50 p-3">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Score Reasons
                      </h3>
                      <ul className="space-y-1 text-xs text-slate-300">
                        {selectedZone.scoreBreakdown.reasons.map((reason, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span
                              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor:
                                  DARK_SEVERITY_STYLES[selectedZone.severity].hex,
                              }}
                            />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Zone Reports with live Verify toggle */}
                    <div className="space-y-2">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Reports in {selectedZone.id} ({selectedZoneReports.length})
                      </h3>
                      <div className="space-y-2">
                        {selectedZoneReports.map((r) => (
                          <div
                            key={r.id}
                            className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5 text-xs transition hover:border-white/[0.12]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-[10px] text-slate-400">
                                {r.id} · {r.source.toUpperCase()} ·{" "}
                                {formatRelativeTime(r.createdAt)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {r.immediateLifeThreat && (
                                  <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                                    Life Threat
                                  </span>
                                )}
                                {r.status !== "verified" ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      actions.setReportStatus(
                                        r.id,
                                        "verified",
                                        "Verified from zone details panel."
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 transition hover:bg-emerald-500/30"
                                  >
                                    <CheckCircle2 className="h-3 w-3" /> Verify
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
                                    className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 transition hover:bg-white/10"
                                  >
                                    Verified
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="mt-1 font-medium text-slate-100">{r.title}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {r.peopleAffected} affected · {r.vulnerableCount} vulnerable ·{" "}
                              {r.needs.map((n) => NEED_LABELS[n]).join(", ")}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>
        </div>

        {/* Simulated Alerts (with 30s auto-escalation) & Audit Log */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.22 }}
          className="grid grid-cols-1 gap-4 xl:grid-cols-12"
        >
          {/* Alerts Queue */}
          <div className="glass-panel rounded-2xl p-4 xl:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
                <BellRing className="h-3.5 w-3.5 text-amber-400" />
                Simulated Authority Alerts ({state.alerts.length})
              </h2>
              <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                AUTO-ESCALATES IN 30S IF UNACKED
              </span>
            </div>
            <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
              {state.alerts.slice(0, 8).map((alert) => {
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
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-xs transition sm:flex-row sm:items-start ${
                      isEscalated
                        ? "border-red-400/45 bg-red-500/10"
                        : "border-white/[0.06] bg-white/[0.025] hover:border-white/[0.12]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[10px]">
                        <span className="font-mono font-semibold text-amber-300">
                          {alert.id} · {alert.zoneId}
                        </span>
                        <span
                          className={`rounded-full border px-1.5 py-0.5 font-semibold uppercase ${
                            alert.status === "acknowledged"
                              ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                              : isEscalated
                              ? "border-red-400/50 bg-red-600 text-white"
                              : "border-sky-400/35 bg-sky-500/15 text-sky-300"
                          }`}
                        >
                          {alert.status}
                          {alert.escalationLevel > 0 && ` L${alert.escalationLevel}`}
                        </span>
                        {isUnacked && isSessionAlert && remainingSec > 0 && (
                          <span className="font-mono text-amber-300">
                            Escalates in {remainingSec}s
                          </span>
                        )}
                        <span className="font-mono text-slate-500">
                          {formatTimeIST(alert.createdAt)} IST
                        </span>
                      </div>
                      <p className="mt-1 font-semibold text-slate-100">{alert.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{alert.message}</p>
                      {alert.acknowledgedBy && (
                        <p className="mt-1 text-[10px] text-emerald-300/90">
                          Acknowledged by {alert.acknowledgedBy}
                        </p>
                      )}
                    </div>

                    {alert.status !== "acknowledged" && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => actions.acknowledgeAlert(alert.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/30"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Acknowledge
                        </button>
                        {!isEscalated && (
                          <button
                            type="button"
                            onClick={() => actions.escalateAlert(alert.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-400/30 bg-red-500/10 px-2 py-1.5 text-[11px] font-semibold text-red-200 hover:bg-red-500/20"
                            title="Escalate now"
                          >
                            <ArrowUpCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Audit Log */}
          <div className="glass-panel rounded-2xl p-4 xl:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
                <ClipboardList className="h-3.5 w-3.5 text-sky-400" />
                Audit Log ({state.auditLog.length})
              </h2>
              <span className="font-mono text-[10px] text-slate-500">IST</span>
            </div>
            <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
              {state.auditLog.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-white/[0.06] bg-slate-950/55 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono font-semibold uppercase text-sky-300">
                      {entry.category}
                    </span>
                    <span className="font-mono text-slate-500">
                      {formatTimeIST(entry.timestamp)} IST
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-slate-100">{entry.action}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                    {entry.details}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    Actor: {entry.actor}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        <footer className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11px] text-slate-500">
          <span>
            RescueMission simulated demo · localStorage persistence · No real emergency
            services contacted.
          </span>
          <span>
            Map tiles &copy;{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="text-slate-400 underline hover:text-slate-200"
            >
              OpenStreetMap
            </a>
          </span>
        </footer>
      </main>
    </div>
  );
}

function StatTile({
  label,
  value,
  sub,
  tone,
  pulse = false,
  icon,
}: {
  label: string;
  value: number;
  sub: string;
  tone: "red" | "sky" | "slate" | "emerald" | "indigo" | "amber";
  pulse?: boolean;
  icon: React.ReactNode;
}) {
  const toneStyles: Record<typeof tone, string> = {
    red: "text-red-400 bg-red-500/12 border-red-400/20",
    sky: "text-sky-400 bg-sky-500/12 border-sky-400/20",
    slate: "text-slate-300 bg-white/[0.06] border-white/[0.08]",
    emerald: "text-emerald-400 bg-emerald-500/12 border-emerald-400/20",
    indigo: "text-indigo-400 bg-indigo-500/12 border-indigo-400/20",
    amber: "text-amber-300 bg-amber-500/12 border-amber-400/20",
  };
  const valueColor: Record<typeof tone, string> = {
    red: "text-red-300",
    sky: "text-white",
    slate: "text-white",
    emerald: "text-emerald-300",
    indigo: "text-indigo-200",
    amber: "text-amber-200",
  };

  return (
    <div className="glass-tile group rounded-2xl p-3 transition hover:border-white/[0.14]">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </span>
        <span
          className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${toneStyles[tone]}`}
        >
          {pulse && (
            <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  tone === "red" ? "bg-red-400" : "bg-amber-400"
                }`}
              />
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  tone === "red" ? "bg-red-500" : "bg-amber-400"
                }`}
              />
            </span>
          )}
          {icon}
        </span>
      </div>
      <p className={`mt-1.5 font-mono text-2xl font-bold leading-none ${valueColor[tone]}`}>
        {value}
      </p>
      <p className="mt-1 truncate text-[10px] text-slate-500">{sub}</p>
    </div>
  );
}
