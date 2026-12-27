"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  CheckCircle2,
  Clock,
  CloudRain,
  MapPin,
  RotateCcw,
  ShieldAlert,
  TriangleAlert,
  Users,
} from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { FACTOR_LABELS, SCORING_WEIGHTS } from "@/lib/scoring";
import {
  NEED_LABELS,
  RESOURCE_TYPE_LABELS,
  formatRelativeTime,
} from "@/lib/format";
import { RescueMap } from "./RescueMap";
import type { SeverityLevel, ZoneScoringFactors } from "@/types/rescue";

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

export function DashboardClient() {
  const { state, actions } = useRescueStore();
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(
    state.zones[0]?.id ?? null
  );

  // Ensure a valid zone is always shown in the details panel
  useEffect(() => {
    if (!selectedZoneId || !state.zones.some((z) => z.id === selectedZoneId)) {
      setSelectedZoneId(state.zones[0]?.id ?? null);
    }
  }, [selectedZoneId, state.zones]);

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

  const selectedZoneRecs = useMemo(() => {
    if (!selectedZone) return [];
    return state.recommendations.filter((rec) => rec.zoneId === selectedZone.id);
  }, [selectedZone, state.recommendations]);

  const summary = useMemo(() => {
    const activeReports = state.reports.filter(
      (r) => r.status !== "merged" && r.status !== "duplicate"
    );
    return {
      criticalZones: state.zones.filter((z) => z.severity === "critical").length,
      peopleAffected: activeReports.reduce((sum, r) => sum + r.peopleAffected, 0),
      activeReports: activeReports.length,
      availableUnits: state.resources.filter((r) => r.status === "available").length,
      unackedAlerts: state.alerts.filter((a) => a.status !== "acknowledged").length,
    };
  }, [state]);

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
                Indore District, India · Flood Priority Dashboard · {state.zones.length} Zones ·{" "}
                {state.reports.length} Reports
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
                units ready
              </span>
              <span>
                <strong className="font-mono text-amber-300">{summary.unackedAlerts}</strong>{" "}
                open alerts
              </span>
            </div>
            <button
              type="button"
              onClick={actions.resetDemoData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          </div>
        </div>
      </header>

      {/* Main Single-Page 3-Pane Dashboard */}
      <main className="mx-auto max-w-[1520px] px-4 py-4 sm:px-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT: Ranked Zone List */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 shadow-lg lg:col-span-3">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Ranked Zones</h2>
                <p className="text-[11px] text-slate-400">
                  Sorted by score out of 100
                </p>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {state.zones.length}
              </span>
            </div>

            <div className="max-h-[620px] divide-y divide-slate-800/80 overflow-y-auto">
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
              heightClassName="h-[600px]"
            />
          </section>

          {/* RIGHT: Zone Details Panel */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 shadow-lg lg:col-span-4">
            {selectedZone ? (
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
                <div className="max-h-[470px] flex-1 space-y-4 overflow-y-auto p-4">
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
                      <div className="flex-1">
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

                  {/* Recommended Units */}
                  {selectedZoneRecs.length > 0 && (
                    <div className="space-y-1.5">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Recommended Resources
                      </h3>
                      <div className="space-y-1.5">
                        {selectedZoneRecs.map((rec) => (
                          <div
                            key={rec.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-100">
                                {rec.resourceName}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {RESOURCE_TYPE_LABELS[rec.resourceType]} · {rec.distanceKm} km ·
                                ETA ~{rec.estimatedEtaMinutes}m
                              </p>
                            </div>
                            <span className="shrink-0 rounded bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-sky-300">
                              {rec.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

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
            ) : null}
          </section>
        </div>

        <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Simulated Indore district flood data persisted in browser localStorage.
            Verified life-threatening reports escalate any zone to Critical.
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
            </a>{" "}
            · AI recommends, officer approves.
          </span>
        </footer>
      </main>
    </div>
  );
}
