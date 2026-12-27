"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  CloudRain,
  MapPin,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
  Users,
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
  { label: string; badge: string; bar: string; hex: string }
> = {
  critical: {
    label: "Critical",
    badge: "bg-red-500/15 text-red-300 border-red-500/40",
    bar: "#ef4444",
    hex: "#f87171",
  },
  high: {
    label: "High",
    badge: "bg-orange-500/15 text-orange-300 border-orange-500/40",
    bar: "#f97316",
    hex: "#fb923c",
  },
  moderate: {
    label: "Moderate",
    badge: "bg-yellow-500/15 text-yellow-200 border-yellow-500/40",
    bar: "#eab308",
    hex: "#facc15",
  },
  low: {
    label: "Low",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    bar: "#22c55e",
    hex: "#4ade80",
  },
};

interface SuggestedUnit {
  resource: Resource;
  distanceKm: number;
  etaMinutes: number;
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

  // Step 1: Inline SOS Form state
  const [sosMessage, setSosMessage] = useState("");
  const [sosZoneId, setSosZoneId] = useState(state.zones[0]?.id ?? "Z-01");
  const [sosPeople, setSosPeople] = useState(6);
  const [sosLifeThreat, setSosLifeThreat] = useState(false);
  const [sosFeedback, setSosFeedback] = useState<string | null>(null);

  // Step 2 & 3: Local Recommend + Approve flow per zone
  const [suggestedZoneId, setSuggestedZoneId] = useState<string | null>(null);
  const [suggestedUnits, setSuggestedUnits] = useState<SuggestedUnit[]>([]);
  const [noUnitsMsg, setNoUnitsMsg] = useState<string | null>(null);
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

  const handleSosSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const message = sosMessage.trim();
    if (!message) return;

    const count = Math.max(1, Number(sosPeople) || 1);
    const shortTitle = message.length > 68 ? `${message.slice(0, 65)}...` : message;

    actions.addReport({
      zoneId: sosZoneId,
      title: shortTitle,
      description: message,
      reporterName: "Citizen SOS (Demo)",
      reporterPhone: "Demo Local",
      source: "app",
      landmark: "Submitted via SOS form",
      peopleAffected: count,
      vulnerableCount: sosLifeThreat ? Math.min(count, 2) : 0,
      needs: sosLifeThreat ? ["boat", "evacuation"] : ["evacuation"],
      waterDepthCm: sosLifeThreat ? 140 : 85,
      immediateLifeThreat: sosLifeThreat,
      initialStatus: sosLifeThreat ? "verified" : "unverified",
    });

    const targetZone = state.zones.find((z) => z.id === sosZoneId);
    setSelectedZoneId(sosZoneId);
    setSosMessage("");
    setSosPeople(6);
    setSosLifeThreat(false);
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
    setNoUnitsMsg(
      picks.length === 0
        ? "No matching available units right now (busy units are never assigned)."
        : null
    );
  };

  const handleApprove = () => {
    if (!selectedZone || suggestedUnits.length === 0) return;

    // Double-check live store state so a busy unit is never dispatched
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
      `Officer approved ${availablePicks.length} free unit(s) for ${selectedZone.name}.`
    );

    setSimulatedAlertBanner({
      id: `A-${String(state.alerts.length + 1).padStart(2, "0")}`,
      zoneName: selectedZone.name,
      units: names,
      timestamp: new Date().toISOString(),
    });
    setSuggestedUnits([]);
    setNoUnitsMsg(null);
  };

  return (
    <div className="min-h-screen bg-[#070c17] text-slate-100">
      {/* Compact Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500 text-slate-950">
              <Activity className="h-5 w-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">
                  RescueMission
                </h1>
                <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Simulated
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Indore District, India · Flood Priority Dashboard · No External APIs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="hidden items-center gap-4 text-slate-300 md:flex">
              <span>
                <strong className="font-mono text-red-400">{summary.criticalZones}</strong>{" "}
                critical
              </span>
              <span>
                <strong className="font-mono text-white">{summary.peopleAffected}</strong>{" "}
                affected
              </span>
              <span>
                <strong className="font-mono text-emerald-400">{summary.availableUnits}</strong>{" "}
                free
              </span>
              <span>
                <strong className="font-mono text-sky-400">{summary.busyUnits}</strong>{" "}
                busy
              </span>
              <span>
                <strong className="font-mono text-amber-300">{summary.unackedAlerts}</strong>{" "}
                alerts
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                actions.resetDemoData();
                setSuggestedUnits([]);
                setSimulatedAlertBanner(null);
                setSosFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1520px] space-y-4 px-4 py-4 sm:px-6">
        {/* SIMULATED Alert Banner after Approval */}
        <AnimatePresence>
          {simulatedAlertBanner && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-start justify-between gap-3 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-xs text-amber-100 shadow-lg"
            >
              <div className="flex items-start gap-2.5">
                <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <p className="font-bold tracking-wide text-amber-200">
                    SIMULATED ALERT SENT TO AUTHORITIES ({simulatedAlertBanner.id})
                  </p>
                  <p className="mt-0.5 text-amber-100/90">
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
                className="rounded p-1 text-amber-200 hover:bg-amber-400/20"
                aria-label="Dismiss alert banner"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* STEP 1: Inline SOS Form */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg">
          <form
            onSubmit={handleSosSubmit}
            className="flex flex-col gap-2.5 lg:flex-row lg:items-center"
          >
            <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-white">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-500 font-mono text-[10px] font-bold text-white">
                1
              </span>
              SOS Report
            </div>

            <select
              aria-label="Select zone for SOS"
              value={sosZoneId}
              onChange={(e) => setSosZoneId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none lg:w-56"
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
              placeholder="SOS message (e.g. Family trapped on roof, water rising fast)"
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                People
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={sosPeople}
                  onChange={(e) => setSosPeople(Number(e.target.value))}
                  className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-[11px] font-medium text-red-200">
                <input
                  type="checkbox"
                  checked={sosLifeThreat}
                  onChange={(e) => setSosLifeThreat(e.target.checked)}
                  className="h-3.5 w-3.5 accent-red-500"
                />
                Verified life threat
              </label>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-500"
              >
                <Send className="h-3.5 w-3.5" />
                Submit SOS
              </button>
            </div>
          </form>
          {sosFeedback && (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {sosFeedback}
            </p>
          )}
        </section>

        {/* Main 3-Pane Dashboard */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT: Ranked Zone List */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 shadow-lg lg:col-span-3">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Ranked Zones</h2>
                <p className="text-[11px] text-slate-400">Sorted by score / 100</p>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {state.zones.length}
              </span>
            </div>

            <div className="max-h-[600px] divide-y divide-slate-800/80 overflow-y-auto">
              {state.zones.map((zone, idx) => {
                const st = DARK_SEVERITY_STYLES[zone.severity];
                const isSelected = selectedZone?.id === zone.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setSelectedZoneId(zone.id)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                      isSelected
                        ? "bg-slate-800/90 ring-1 ring-inset ring-sky-500/40"
                        : "hover:bg-slate-800/50"
                    }`}
                  >
                    <div
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold text-slate-950"
                      style={{ backgroundColor: st.hex }}
                    >
                      {idx + 1}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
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
                          className={`rounded-full border px-1.5 py-0.5 font-semibold uppercase ${st.badge}`}
                        >
                          {st.label}
                        </span>
                        {zone.hasConfirmedLifeThreat && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-red-600 px-1.5 py-0.5 font-semibold text-white">
                            <ShieldAlert className="h-2.5 w-2.5" /> Life Threat
                          </span>
                        )}
                        {zone.isSilentZone && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 font-semibold text-amber-300">
                            <TriangleAlert className="h-2.5 w-2.5" /> Silent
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
          </section>

          {/* CENTER: Dark Leaflet Map */}
          <section className="lg:col-span-5">
            <RescueMap
              zones={state.zones}
              reports={state.reports}
              resources={state.resources}
              selectedZoneId={selectedZone?.id ?? null}
              onSelectZone={setSelectedZoneId}
              heightClassName="h-[580px]"
            />
          </section>

          {/* RIGHT: Zone Details + Recommend & Approve Flow */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 shadow-lg lg:col-span-4">
            {selectedZone && (
              <motion.div
                key={selectedZone.id}
                initial={{ opacity: 0.4, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16 }}
                className="flex h-full flex-col"
              >
                {/* Details Header */}
                <div className="border-b border-slate-800 bg-slate-950/70 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-sky-400">
                          {selectedZone.id} · {selectedZone.wardRange}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            DARK_SEVERITY_STYLES[selectedZone.severity].badge
                          }`}
                        >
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
                    <div className="text-right">
                      <div className="font-mono text-3xl font-bold leading-none text-white">
                        {selectedZone.score}
                      </div>
                      <div className="mt-1 text-[10px] font-medium uppercase text-slate-400">
                        / 100
                      </div>
                    </div>
                  </div>

                  {/* Quick Metrics */}
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2">
                      <span className="flex items-center gap-1 text-[10px] text-slate-400">
                        <Users className="h-3 w-3" /> Affected
                      </span>
                      <p className="mt-0.5 font-mono text-sm font-bold text-white">
                        {selectedZone.estimatedPeopleAffected}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {selectedZone.estimatedVulnerable} vuln.
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2">
                      <span className="flex items-center gap-1 text-[10px] text-slate-400">
                        <CloudRain className="h-3 w-3" /> Rain
                      </span>
                      <p className="mt-0.5 font-mono text-sm font-bold text-white">
                        {selectedZone.rainfallMmPerHr}
                      </p>
                      <p className="text-[10px] capitalize text-slate-500">
                        mm/hr · {selectedZone.forecastTrend}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2">
                      <span className="flex items-center gap-1 text-[10px] text-slate-400">
                        <Clock className="h-3 w-3" /> Wait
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
                <div className="max-h-[455px] flex-1 space-y-4 overflow-y-auto p-4">
                  {/* STEP 2 & 3: Recommend Resources + Approve */}
                  <div className="space-y-2.5 rounded-xl border border-sky-500/30 bg-sky-950/25 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-sky-200">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-500 font-mono text-[10px] font-bold text-slate-950">
                          2
                        </span>
                        Dispatch Flow ({summary.availableUnits} free)
                      </div>
                      <button
                        type="button"
                        onClick={handleRecommend}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 transition hover:bg-sky-400"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Recommend resources
                      </button>
                    </div>

                    {noUnitsMsg && (
                      <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200">
                        {noUnitsMsg}
                      </p>
                    )}

                    {suggestedUnits.length > 0 && (
                      <div className="space-y-2">
                        {suggestedUnits.map((pick) => (
                          <div
                            key={pick.resource.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-2 text-xs"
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
                            <span className="shrink-0 font-mono text-[10px] text-slate-400">
                              {pick.resource.callsign}
                            </span>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={handleApprove}
                          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                        >
                          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-950/20 font-mono text-[10px]">
                            3
                          </span>
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                          Approve &amp; Send Simulated Alert
                        </button>
                      </div>
                    )}

                    {assignedToSelectedZone.length > 0 && (
                      <div className="border-t border-slate-800/80 pt-2">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Busy Units Assigned to {selectedZone.id} (
                          {assignedToSelectedZone.length})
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
                    <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-200">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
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

                  {/* Silent Zone Warning */}
                  {selectedZone.isSilentZone && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <div>
                        <p className="font-semibold">Silent Zone Flag</p>
                        <p className="mt-0.5 text-[11px] text-amber-300/90">
                          {selectedZone.silentZoneReason}
                        </p>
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
                              <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor:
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
                  <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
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
                                DARK_SEVERITY_STYLES[selectedZone.severity].bar,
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
                          className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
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
                                  className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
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
                                  className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-slate-800"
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
          </section>
        </div>

        {/* Simulated Alerts Log */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 shadow-lg">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <BellRing className="h-3.5 w-3.5 text-amber-400" />
              Simulated Authority Alerts ({state.alerts.length})
            </h2>
            <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
              LOCAL SIMULATION ONLY · NO REAL SERVICES CONTACTED
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4">
            {state.alerts.slice(0, 4).map((alert) => (
              <div
                key={alert.id}
                className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-mono font-semibold text-amber-300">
                    {alert.id} · {alert.zoneId}
                  </span>
                  <span className="font-mono text-slate-500">
                    {formatTimeIST(alert.createdAt)} IST
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 font-semibold text-slate-100">
                  {alert.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">
                  {alert.message}
                </p>
              </div>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11px] text-slate-500">
          <span>
            RescueMission simulated demo · localStorage persistence · No external APIs or
            real emergency services contacted.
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
