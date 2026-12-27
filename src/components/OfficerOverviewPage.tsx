"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Edit3, MapPin, Radio, X } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { useDutyClock } from "@/components/AppShell";
import { clusterReportsIntoProblemAreas } from "@/lib/clusters";
import { haversineDistanceKm } from "@/lib/allocation";
import { FACTOR_LABELS, SCORING_WEIGHTS } from "@/lib/scoring";
import {
  PRIORITY_META,
  pickAvailableUnitsForZone,
  shortZoneLabel,
  summarizeDispatchLabel,
  type SuggestedUnit,
} from "@/lib/ui";
import {
  NEED_LABELS,
  RESOURCE_TYPE_LABELS,
  formatRelativeTime,
  formatTimeIST,
} from "@/lib/format";
import { RegionMap } from "@/components/RegionMap";
import type { ZoneScoringFactors } from "@/types/rescue";

export function OfficerOverviewPage() {
  const { state, actions } = useRescueStore();
  const { elapsedSessionMinutes } = useDutyClock();

  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(
    state.zones[0]?.id ?? null
  );
  const [suggestedZoneId, setSuggestedZoneId] = useState<string | null>(null);
  const [suggestedUnits, setSuggestedUnits] = useState<SuggestedUnit[]>([]);
  const [noUnitsMsg, setNoUnitsMsg] = useState<string | null>(null);
  const [recActionMode, setRecActionMode] = useState<"none" | "edit" | "reject">("none");
  const [recReason, setRecReason] = useState("");
  const [swapResourceId, setSwapResourceId] = useState("");
  const [alertNotice, setAlertNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedZoneId || !state.zones.some((z) => z.id === selectedZoneId)) {
      setSelectedZoneId(state.zones[0]?.id ?? null);
    }
  }, [selectedZoneId, state.zones]);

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

  const freeResources = useMemo(
    () => state.resources.filter((r) => r.status === "available"),
    [state.resources]
  );

  const lastReportByZone = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of state.reports) {
      const existing = map.get(r.zoneId);
      if (!existing || r.createdAt > existing) map.set(r.zoneId, r.createdAt);
    }
    return map;
  }, [state.reports]);

  const summary = useMemo(() => {
    const activeReports = state.reports.filter(
      (r) => r.status !== "merged" && r.status !== "duplicate"
    );
    return {
      criticalCount: state.zones.filter((z) => z.severity === "critical").length,
      peopleAtRisk: activeReports.reduce((sum, r) => sum + r.peopleAffected, 0),
      pendingApprovals: state.recommendations.filter((r) => r.status === "pending").length,
    };
  }, [state]);

  const topMiniAreas = useMemo(
    () => clusterReportsIntoProblemAreas(state.reports, state.zones, 1).slice(0, 4),
    [state.reports, state.zones]
  );

  const reportCoordsById = useMemo(
    () => new Map(state.reports.map((r) => [r.id, r.location])),
    [state.reports]
  );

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
        `Sent ${availablePicks.length} free unit(s) to ${selectedZone.name}.`
    );
    setAlertNotice(
      `Simulated alert sent for ${selectedZone.name}. Marked busy: ${names.join(", ")} (${formatTimeIST(
        new Date().toISOString()
      )} IST).`
    );
    setSuggestedUnits([]);
    setRecActionMode("none");
    setRecReason("");
    setNoUnitsMsg(null);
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
    setNoUnitsMsg("Recommendation rejected and logged.");
  };

  return (
    <div className="space-y-4 px-3.5 py-4 sm:px-5">
      {/* Compact single-sentence summary */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
        <h1 className="font-display text-xl font-bold text-ink sm:text-2xl">
          {summary.criticalCount} area{summary.criticalCount === 1 ? " is" : "s are"}{" "}
          <span className="text-critical">Critical</span>, {summary.peopleAtRisk} people
          need help, and {summary.pendingApprovals} approval
          {summary.pendingApprovals === 1 ? " is" : "s are"} waiting.
        </h1>
        <Link href="/alerts" className="text-xs font-medium text-water hover:underline">
          Open alerts &amp; approvals
        </Link>
      </div>

      {alertNotice && (
        <div className="flex items-start justify-between gap-2 border-l-[3px] border-warning bg-high-subtle px-3 py-2 text-xs text-ink">
          <span>{alertNotice} No real services contacted.</span>
          <button
            type="button"
            onClick={() => setAlertNotice(null)}
            aria-label="Dismiss notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Classic 3-pane layout: Ranked zone list (left) · Large map (middle) · Zone details (right) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT: Ranked zone list */}
        <section
          aria-label="Ranked zone list"
          className="order-2 flex flex-col overflow-hidden rounded-sm border border-rule bg-panel lg:order-1 lg:col-span-3"
        >
          <div className="flex items-center justify-between border-b border-rule px-3.5 py-2.5">
            <h2 className="font-display text-base font-bold text-ink">Ranked zones</h2>
            <Link href="/zones" className="text-xs font-medium text-water hover:underline">
              All {state.zones.length}
            </Link>
          </div>

          <div className="max-h-[460px] divide-y divide-rule overflow-y-auto lg:max-h-[540px]">
            {state.zones.map((zone, idx) => {
              const p = PRIORITY_META[zone.severity];
              const isSelected = selectedZone?.id === zone.id;
              const isCritical = zone.severity === "critical";
              const waitMinutes = zone.minutesWithoutHelp + elapsedSessionMinutes;
              const waitPct = Math.min(
                100,
                Math.max(12, Math.round((waitMinutes / 180) * 100))
              );
              const lastIso = lastReportByZone.get(zone.id);

              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setSelectedZoneId(zone.id)}
                  className={`relative block w-full px-3.5 py-2.5 text-left transition-colors ${
                    isSelected ? "bg-water-wash" : "bg-panel hover:bg-canvas"
                  }`}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[3px] bg-water"
                    />
                  )}
                  <div className="grid grid-cols-[18px_minmax(0,1fr)_38px] items-start gap-2">
                    <span className="font-display text-base font-bold leading-none tabular-nums text-muted">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="truncate font-display text-[16px] font-semibold leading-tight text-ink">
                        {zone.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] tabular-nums">
                        <span
                          className={`rounded-sm border px-1.5 py-[1px] font-semibold leading-tight ${p.badgeClass}`}
                        >
                          {p.label}
                        </span>
                        {zone.isSilentZone && (
                          <span className="rounded-sm border border-warning bg-high-subtle px-1 py-[1px] font-semibold leading-tight text-warning-ink">
                            Check
                          </span>
                        )}
                        <span className="text-muted">
                          {zone.estimatedPeopleAffected}p ·{" "}
                          {lastIso ? formatRelativeTime(lastIso) : "none"}
                        </span>
                      </div>
                    </div>
                    <span
                      className="text-right font-display text-lg font-bold leading-none tabular-nums"
                      style={{ color: p.textHex }}
                    >
                      {zone.score}
                    </span>
                  </div>

                  {isCritical && (
                    <div className="mt-1.5 h-[5px] w-full bg-canvas">
                      <div
                        className="h-full border-r-2 border-critical-solid-hover bg-critical"
                        style={{ width: `${waitPct}%` }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* MIDDLE: Large light map */}
        <section
          aria-label="Indore survey map"
          className="order-1 min-w-0 overflow-hidden rounded-sm border border-rule bg-panel lg:order-2 lg:col-span-5"
        >
          <RegionMap
            variant="full"
            zones={state.zones}
            reports={state.reports}
            resources={state.resources}
            selectedZoneId={selectedZone?.id ?? null}
            onSelectZone={setSelectedZoneId}
            heightClassName="h-[340px] sm:h-[420px] lg:h-[460px]"
            showInspector={true}
            showLinkControls={true}
          />
        </section>

        {/* RIGHT: Zone details panel */}
        <section
          aria-label="Selected zone details"
          className="order-3 flex flex-col overflow-hidden rounded-sm border border-rule bg-panel lg:col-span-4"
        >
          {selectedZone && (
            <>
              <div className="border-b border-rule px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-display font-bold text-muted">
                        {shortZoneLabel(selectedZone.id)}
                      </span>
                      <span
                        className={`rounded-sm border px-1.5 py-[1px] font-semibold ${
                          PRIORITY_META[selectedZone.severity].badgeClass
                        }`}
                      >
                        {PRIORITY_META[selectedZone.severity].label}
                      </span>
                    </div>
                    <h2 className="mt-0.5 font-display text-xl font-bold leading-tight text-ink">
                      {selectedZone.name}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] tabular-nums text-muted">
                      <MapPin className="h-3 w-3" />
                      {selectedZone.estimatedPeopleAffected} people · Wait{" "}
                      {selectedZone.minutesWithoutHelp + elapsedSessionMinutes} min
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <div
                      className="font-display text-3xl font-bold leading-none"
                      style={{ color: PRIORITY_META[selectedZone.severity].textHex }}
                    >
                      {selectedZone.score}
                    </div>
                    <div className="text-[11px] text-muted">/ 100</div>
                  </div>
                </div>
              </div>

              <div className="max-h-[480px] flex-1 space-y-4 overflow-y-auto px-4 py-3 text-xs">
                {selectedZone.hasConfirmedLifeThreat && (
                  <div className="border-l-[3px] border-critical bg-critical-subtle px-2.5 py-2">
                    <p className="font-semibold text-critical">
                      Marked Critical — verified life-threatening report
                    </p>
                    {selectedZone.scoreBreakdown.overrideApplied && (
                      <p className="text-muted">
                        Weighted total{" "}
                        {Object.values(
                          selectedZone.scoreBreakdown.weightedContributions
                        )
                          .reduce((a, b) => a + b, 0)
                          .toFixed(1)}{" "}
                        → escalated to {selectedZone.score}.
                      </p>
                    )}
                  </div>
                )}

                {selectedZone.isSilentZone && (
                  <div className="space-y-2 border-l-[3px] border-warning bg-high-subtle px-2.5 py-2">
                    <p className="font-semibold text-warning-ink">
                      Silent zone — verification needed
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => actions.flagSilentZoneCheck(selectedZone.id)}
                        className="inline-flex items-center gap-1 rounded-sm border border-warning bg-warning px-2 py-1 font-semibold text-ink"
                      >
                        <Radio className="h-3 w-3" />
                        Check now
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          actions.markSilentZoneVerified(
                            selectedZone.id,
                            "Checked via radio from Officer Overview."
                          )
                        }
                        className="rounded-sm border border-rule bg-panel px-2 py-1 font-medium text-ink"
                      >
                        Mark contacted
                      </button>
                    </div>
                  </div>
                )}

                {/* Dispatch action */}
                <div className="space-y-2 border border-rule p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">
                      Units ({freeResources.length} free)
                    </span>
                    <button
                      type="button"
                      onClick={handleRecommend}
                      className="rounded-sm border border-water bg-water px-2.5 py-1 font-medium text-panel hover:bg-accent-solid-hover"
                    >
                      Recommend units for {shortZoneLabel(selectedZone.id)}
                    </button>
                  </div>

                  {noUnitsMsg && <p className="text-muted">{noUnitsMsg}</p>}

                  {suggestedUnits.length > 0 && (
                    <div className="space-y-2 border-t border-rule pt-2">
                      <ul className="divide-y divide-rule border border-rule">
                        {suggestedUnits.map((pick) => (
                          <li
                            key={pick.resource.id}
                            className="flex items-center justify-between gap-2 px-2 py-1.5"
                          >
                            <span className="truncate font-medium text-ink">
                              {pick.resource.name}
                            </span>
                            <div className="flex shrink-0 items-center gap-1">
                              <span className="tabular-nums text-muted">
                                {pick.distanceKm} km
                              </span>
                              {recActionMode === "edit" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSuggestedUnits((prev) =>
                                      prev.filter((u) => u.resource.id !== pick.resource.id)
                                    )
                                  }
                                  className="text-critical"
                                  aria-label={`Remove ${pick.resource.name}`}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>

                      {recActionMode === "edit" && (
                        <div className="flex gap-1">
                          <select
                            value={swapResourceId}
                            onChange={(e) => setSwapResourceId(e.target.value)}
                            className="min-w-0 flex-1 rounded-sm border border-rule bg-panel px-2 py-1 text-xs"
                          >
                            <option value="">Add free unit</option>
                            {freeResources
                              .filter(
                                (u) => !suggestedUnits.some((s) => s.resource.id === u.id)
                              )
                              .map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.name}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            disabled={!swapResourceId}
                            onClick={handleAddUnitToEdit}
                            className="rounded-sm border border-ink px-2 py-1 font-medium text-ink disabled:opacity-40"
                          >
                            Add
                          </button>
                        </div>
                      )}

                      {recActionMode === "reject" && (
                        <div className="space-y-1.5 bg-critical-subtle p-2">
                          <input
                            value={recReason}
                            onChange={(e) => setRecReason(e.target.value)}
                            placeholder="Reason for rejecting"
                            className="w-full rounded-sm border border-rule bg-panel px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={handleReject}
                            className="rounded-sm border border-critical bg-critical px-2.5 py-1 font-medium text-panel"
                          >
                            Reject recommendation
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={handleApprove}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-sm border border-ink bg-ink px-2.5 py-1.5 font-semibold text-panel"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {summarizeDispatchLabel(selectedZone, suggestedUnits)}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRecActionMode((m) => (m === "edit" ? "none" : "edit"))
                          }
                          className="inline-flex items-center gap-1 rounded-sm border border-rule px-2 py-1.5 font-medium text-ink"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRecActionMode((m) => (m === "reject" ? "none" : "reject"))
                          }
                          className="rounded-sm border border-rule px-2 py-1.5 font-medium text-critical"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Score breakdown */}
                <div className="space-y-1.5">
                  <h3 className="font-display text-sm font-bold text-ink">
                    Score breakdown
                  </h3>
                  {(Object.keys(SCORING_WEIGHTS) as (keyof ZoneScoringFactors)[]).map(
                    (key) => {
                      const maxPts = Math.round(SCORING_WEIGHTS[key] * 100);
                      const contrib =
                        selectedZone.scoreBreakdown.weightedContributions[key];
                      return (
                        <div key={key} className="space-y-0.5 tabular-nums">
                          <div className="flex justify-between">
                            <span className="text-ink">{FACTOR_LABELS[key]}</span>
                            <span className="text-muted">
                              <strong className="text-ink">{contrib.toFixed(1)}</strong> /{" "}
                              {maxPts}
                            </span>
                          </div>
                          <div className="h-[4px] bg-canvas">
                            <div
                              className="h-full"
                              style={{
                                width: `${Math.min(100, (contrib / maxPts) * 100)}%`,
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

                {/* Score reasons */}
                <div className="space-y-1 border-t border-rule pt-2.5">
                  <h3 className="font-display text-sm font-bold text-ink">
                    Score reasons
                  </h3>
                  <ul className="list-disc space-y-0.5 pl-4 text-ink">
                    {selectedZone.scoreBreakdown.reasons.slice(0, 4).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                {/* Reports */}
                <div className="space-y-1.5 border-t border-rule pt-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-ink">
                      Reports ({selectedZoneReports.length})
                    </h3>
                    <Link
                      href={`/zones/${selectedZone.id}`}
                      className="text-water hover:underline"
                    >
                      Full zone page
                    </Link>
                  </div>
                  <div className="divide-y divide-rule border border-rule">
                    {selectedZoneReports.slice(0, 4).map((r) => (
                      <div key={r.id} className="flex items-start justify-between gap-2 p-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">{r.title}</p>
                          <p className="text-[11px] text-muted">
                            {r.id} · {r.peopleAffected}p
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            actions.setReportStatus(
                              r.id,
                              r.status === "verified" ? "unverified" : "verified",
                              "Toggled on Officer Overview."
                            )
                          }
                          className={`shrink-0 rounded-sm border px-1.5 py-0.5 text-[11px] font-medium ${
                            r.status === "verified"
                              ? "border-rule bg-canvas text-ink"
                              : "border-water bg-water text-panel"
                          }`}
                        >
                          {r.status === "verified" ? "Verified" : "Verify"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Row of lazy, non-draggable mini maps below */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-ink">
            Grouped problem areas
          </h2>
          <Link
            href="/areas"
            className="inline-flex items-center gap-1 text-xs font-medium text-water hover:underline"
          >
            See all similar areas
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {topMiniAreas.map((area) => {
            const meta = PRIORITY_META[area.priority];
            const pts = area.reportIds
              .map((id) => reportCoordsById.get(id))
              .filter((p): p is { lat: number; lng: number } => Boolean(p));
            const mapHref = `/map?area=${encodeURIComponent(
              area.id
            )}&lat=${area.center.lat.toFixed(5)}&lng=${area.center.lng.toFixed(5)}&dist=1`;

            return (
              <Link
                key={area.id}
                href={mapHref}
                className="flex flex-col overflow-hidden rounded-sm border border-rule bg-panel transition-colors hover:border-ink"
              >
                <RegionMap
                  variant="mini"
                  zones={state.zones}
                  focusZoneId={area.zoneId}
                  heightClassName="h-[130px]"
                />
                <div className="space-y-1 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-ink">
                      {NEED_LABELS[area.problemType]}
                    </span>
                    <span
                      className={`rounded-sm border px-1.5 py-[1px] text-[11px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <p className="tabular-nums text-muted">
                    {area.reportCount} report{area.reportCount === 1 ? "" : "s"} ·{" "}
                    {area.peopleAffected} people · {RESOURCE_TYPE_LABELS[area.problemType === "boat" ? "boat" : area.problemType === "medical" ? "ambulance" : area.problemType === "shelter" ? "shelter" : area.problemType === "evacuation" ? "team" : "supply"]}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
