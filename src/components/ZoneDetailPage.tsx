"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Edit3, MapPin, Radio, X } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { useDutyClock } from "@/components/AppShell";
import { haversineDistanceKm } from "@/lib/allocation";
import { FACTOR_LABELS, SCORING_WEIGHTS } from "@/lib/scoring";
import {
  PRIORITY_META,
  buildZoneSummary,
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
import type { ZoneScoringFactors } from "@/types/rescue";

export function ZoneDetailPage({ zoneId }: { zoneId: string }) {
  const { state, actions } = useRescueStore();
  const { elapsedSessionMinutes } = useDutyClock();

  const [suggestedUnits, setSuggestedUnits] = useState<SuggestedUnit[]>([]);
  const [noUnitsMsg, setNoUnitsMsg] = useState<string | null>(null);
  const [recActionMode, setRecActionMode] = useState<"none" | "edit" | "reject">("none");
  const [recReason, setRecReason] = useState("");
  const [swapResourceId, setSwapResourceId] = useState("");
  const [alertNotice, setAlertNotice] = useState<string | null>(null);

  const zone = useMemo(
    () => state.zones.find((z) => z.id === zoneId) ?? null,
    [state.zones, zoneId]
  );

  const zoneReports = useMemo(
    () => state.reports.filter((r) => r.zoneId === zoneId && r.status !== "merged"),
    [state.reports, zoneId]
  );

  const assignedUnits = useMemo(
    () => state.resources.filter((r) => r.assignedZoneId === zoneId),
    [state.resources, zoneId]
  );

  const freeResources = useMemo(
    () => state.resources.filter((r) => r.status === "available"),
    [state.resources]
  );

  if (!zone) {
    return (
      <div className="mx-auto max-w-[960px] space-y-3 px-4 py-8">
        <h1 className="font-display text-2xl font-bold text-ink">Zone not found</h1>
        <Link href="/zones" className="text-sm font-medium text-water underline">
          Back to ranked zones
        </Link>
      </div>
    );
  }

  const p = PRIORITY_META[zone.severity];
  const waitMinutes = zone.minutesWithoutHelp + elapsedSessionMinutes;

  const handleRecommend = () => {
    const picks = pickAvailableUnitsForZone(zone, state.resources);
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
    if (!swapResourceId) return;
    if (suggestedUnits.some((u) => u.resource.id === swapResourceId)) return;
    const res = freeResources.find((r) => r.id === swapResourceId);
    if (!res) return;
    const distanceKm = haversineDistanceKm(res.location, zone.center);
    const speedKmh = res.type === "boat" ? 18 : res.type === "ambulance" ? 28 : 24;
    const etaMinutes = Math.max(6, Math.round((distanceKm / speedKmh) * 60 + 3));
    setSuggestedUnits((prev) => [...prev, { resource: res, distanceKm, etaMinutes }]);
    setSwapResourceId("");
  };

  const handleApprove = () => {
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
      zone.id,
      ids,
      recReason.trim() || `Sent ${availablePicks.length} free unit(s) to ${zone.name}.`
    );
    setAlertNotice(
      `Simulated alert sent for ${zone.name}. Marked busy: ${names.join(", ")} (${formatTimeIST(
        new Date().toISOString()
      )} IST). No real services contacted.`
    );
    setSuggestedUnits([]);
    setRecActionMode("none");
    setRecReason("");
    setNoUnitsMsg(null);
  };

  const handleReject = () => {
    actions.rejectRecommendation(
      zone.id,
      suggestedUnits.map((u) => u.resource.id),
      recReason.trim() || "Officer declined recommended units."
    );
    setSuggestedUnits([]);
    setRecActionMode("none");
    setRecReason("");
    setNoUnitsMsg("Recommendation rejected and recorded in duty log.");
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-4 px-3.5 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/zones"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-water hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to ranked zones
        </Link>
        <Link href="/" className="text-xs font-medium text-muted hover:text-ink">
          View on map
        </Link>
      </div>

      {/* Zone header + summary */}
      <section className="rounded-sm border border-rule bg-panel">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule px-4 py-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-display font-bold tabular-nums text-muted">
                {shortZoneLabel(zone.id)} · {zone.wardRange}
              </span>
              <span
                className={`rounded-sm border px-1.5 py-[1px] font-semibold ${p.badgeClass}`}
              >
                {p.label}
              </span>
              {zone.isSilentZone && (
                <span className="rounded-sm border border-warning bg-high-subtle px-1.5 py-[1px] font-semibold text-warning-ink">
                  Check now
                </span>
              )}
            </div>
            <h1 className="font-display text-3xl font-bold leading-tight text-ink">
              {zone.name}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-ink">
              {buildZoneSummary(zone)}
            </p>
            <p className="flex items-center gap-1 text-xs tabular-nums text-muted">
              <MapPin className="h-3.5 w-3.5" />
              {zone.center.lat.toFixed(4)}°N, {zone.center.lng.toFixed(4)}°E · Last
              verified {formatRelativeTime(zone.lastVerifiedAt)}
            </p>
          </div>

          <div className="text-right tabular-nums">
            <div
              className="font-display text-5xl font-bold leading-none"
              style={{ color: p.textHex }}
            >
              {zone.score}
            </div>
            <div className="mt-1 text-xs text-muted">Score out of 100</div>
          </div>
        </div>

        <dl className="grid grid-cols-2 divide-x divide-y divide-rule text-xs tabular-nums sm:grid-cols-4 sm:divide-y-0">
          <div className="px-4 py-2.5">
            <dt className="text-muted">People at risk</dt>
            <dd className="font-display text-xl font-bold text-ink">
              {zone.estimatedPeopleAffected}
            </dd>
            <dd className="text-[11px] text-muted">
              {zone.estimatedVulnerable} vulnerable
            </dd>
          </div>
          <div className="px-4 py-2.5">
            <dt className="text-muted">Rainfall</dt>
            <dd className="font-display text-xl font-bold text-ink">
              {zone.rainfallMmPerHr} mm/h
            </dd>
            <dd className="text-[11px] capitalize text-muted">{zone.forecastTrend}</dd>
          </div>
          <div className="px-4 py-2.5">
            <dt className="text-muted">Road access</dt>
            <dd className="font-display text-xl font-bold capitalize text-ink">
              {zone.accessDifficulty}
            </dd>
            <dd className="text-[11px] text-muted">Score {zone.accessScore} / 100</dd>
          </div>
          <div className="px-4 py-2.5">
            <dt className="text-muted">Wait time</dt>
            <dd
              className={`font-display text-xl font-bold ${
                zone.severity === "critical" ? "text-critical" : "text-ink"
              }`}
            >
              {waitMinutes} min
            </dd>
            <dd className="text-[11px] text-muted">{zoneReports.length} active reports</dd>
          </div>
        </dl>

        {zone.severity === "critical" && (
          <div className="h-[5px] w-full bg-canvas">
            <div
              className="h-full border-r-2 border-critical-solid-hover bg-critical"
              style={{
                width: `${Math.min(100, Math.max(12, Math.round((waitMinutes / 180) * 100)))}%`,
              }}
            />
          </div>
        )}
      </section>

      {alertNotice && (
        <div className="border-l-[3px] border-warning bg-high-subtle px-3.5 py-2.5 text-xs text-ink">
          {alertNotice}
        </div>
      )}

      {zone.hasConfirmedLifeThreat && (
        <div className="border-l-[3px] border-critical bg-critical-subtle px-3.5 py-2.5 text-xs text-ink">
          <p className="font-semibold text-critical">
            Marked Critical due to verified life-threatening report
          </p>
          <p className="mt-0.5 tabular-nums text-muted">
            {zone.scoreBreakdown.overrideApplied
              ? `Weighted total was ${Object.values(
                  zone.scoreBreakdown.weightedContributions
                )
                  .reduce((a, b) => a + b, 0)
                  .toFixed(1)}; escalated to ${zone.score} per rule.`
              : "Verified life-threatening report confirms Critical priority."}
          </p>
        </div>
      )}

      {zone.isSilentZone && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-warning bg-high-subtle px-3.5 py-3 text-xs text-ink">
          <div className="space-y-0.5">
            <p className="font-semibold text-warning-ink">
              Silent zone — verification needed
            </p>
            <p>{zone.silentZoneReason}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => actions.flagSilentZoneCheck(zone.id)}
              className="inline-flex items-center gap-1.5 rounded-sm border border-warning bg-warning px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-high-solid-hover"
            >
              <Radio className="h-3.5 w-3.5" />
              Check {shortZoneLabel(zone.id)} now
            </button>
            <button
              type="button"
              onClick={() =>
                actions.markSilentZoneVerified(
                  zone.id,
                  "Patrol verified silent zone via radio."
                )
              }
              className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
            >
              Mark verified
            </button>
          </div>
        </div>
      )}

      {/* Main two-column breakdown & dispatch */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Score reasons & factor breakdown */}
        <section className="space-y-4 rounded-sm border border-rule bg-panel p-4 lg:col-span-6">
          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold text-ink">Score reasons</h2>
            <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink">
              {zone.scoreBreakdown.reasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
            <p className="text-xs text-muted">Access note: {zone.accessNotes}</p>
          </div>

          <div className="space-y-2 border-t border-rule pt-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-base font-bold text-ink">
                Factor breakdown
              </h3>
              <span className="text-xs tabular-nums text-muted">Total out of 100</span>
            </div>
            <div className="space-y-2">
              {(Object.keys(SCORING_WEIGHTS) as (keyof ZoneScoringFactors)[]).map(
                (key) => {
                  const maxPts = Math.round(SCORING_WEIGHTS[key] * 100);
                  const contrib = zone.scoreBreakdown.weightedContributions[key];
                  const pct = Math.min(100, (contrib / maxPts) * 100);
                  return (
                    <div key={key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-ink">{FACTOR_LABELS[key]}</span>
                        <span className="text-muted">
                          <strong className="text-ink">{contrib.toFixed(1)}</strong> /{" "}
                          {maxPts}
                        </span>
                      </div>
                      <div className="h-[5px] w-full bg-canvas">
                        <div
                          className="h-full"
                          style={{ width: `${pct}%`, backgroundColor: p.barHex }}
                        />
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        </section>

        {/* Dispatch units */}
        <section className="space-y-3 rounded-sm border border-rule bg-panel p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                Dispatch units
              </h2>
              <p className="text-xs tabular-nums text-muted">
                {freeResources.length} free units ready · busy units are never assigned
              </p>
            </div>
            <button
              type="button"
              onClick={handleRecommend}
              className="rounded-sm border border-water bg-water px-3 py-1.5 text-xs font-medium text-panel hover:bg-accent-solid-hover"
            >
              Recommend units for {shortZoneLabel(zone.id)}
            </button>
          </div>

          {noUnitsMsg && (
            <p className="border-l-2 border-warning bg-high-subtle px-2.5 py-2 text-xs text-ink">
              {noUnitsMsg}
            </p>
          )}

          {suggestedUnits.length > 0 && (
            <div className="space-y-2 border-t border-rule pt-2.5">
              <ul className="divide-y divide-rule border border-rule">
                {suggestedUnits.map((pick) => (
                  <li
                    key={pick.resource.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{pick.resource.name}</p>
                      <p className="tabular-nums text-muted">
                        {RESOURCE_TYPE_LABELS[pick.resource.type]} · {pick.distanceKm} km ·
                        ETA {pick.etaMinutes} min · Free
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="font-display text-xs font-semibold text-muted">
                        {pick.resource.callsign}
                      </span>
                      {recActionMode === "edit" && (
                        <button
                          type="button"
                          onClick={() =>
                            setSuggestedUnits((prev) =>
                              prev.filter((u) => u.resource.id !== pick.resource.id)
                            )
                          }
                          aria-label={`Remove ${pick.resource.name}`}
                          className="rounded-sm border border-rule p-0.5 text-critical hover:bg-critical-subtle"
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
                      value={swapResourceId}
                      onChange={(e) => setSwapResourceId(e.target.value)}
                      className="flex-1 rounded-sm border border-rule bg-panel px-2 py-1.5 text-xs text-ink"
                    >
                      <option value="">Select another free unit</option>
                      {freeResources
                        .filter(
                          (u) => !suggestedUnits.some((s) => s.resource.id === u.id)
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
                <div className="space-y-2 border border-critical bg-critical-subtle p-2.5">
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
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-ink bg-ink px-3 py-2 text-xs font-semibold text-panel hover:bg-accent-solid-hover"
                >
                  <Check className="h-3.5 w-3.5" />
                  {summarizeDispatchLabel(zone, suggestedUnits)}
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
                  className="rounded-sm border border-rule bg-panel px-2.5 py-2 text-xs font-medium text-critical hover:bg-critical-subtle"
                >
                  Reject
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-rule pt-3">
            <h3 className="mb-1.5 text-xs font-semibold text-ink">
              Assigned units ({assignedUnits.length})
            </h3>
            {assignedUnits.length === 0 ? (
              <p className="text-xs text-muted">
                No units assigned yet. Use Recommend units above to stage a dispatch.
              </p>
            ) : (
              <ul className="divide-y divide-rule border border-rule text-xs">
                {assignedUnits.map((u) => (
                  <li
                    key={u.id}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <div>
                      <p className="font-semibold text-ink">{u.name}</p>
                      <p className="text-[11px] text-muted">
                        {u.callsign} · {RESOURCE_TYPE_LABELS[u.type]} · {u.agency}
                      </p>
                    </div>
                    <span className="capitalize text-ink">
                      {u.status.replace("_", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Zone reports */}
      <section className="rounded-sm border border-rule bg-panel">
        <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
          <h2 className="font-display text-lg font-bold text-ink">
            Reports in {shortZoneLabel(zone.id)} ({zoneReports.length})
          </h2>
          <Link href="/reports" className="text-xs font-medium text-water hover:underline">
            All reports
          </Link>
        </div>

        <div className="divide-y divide-rule">
          {zoneReports.map((r) => (
            <div
              key={r.id}
              className="flex flex-col justify-between gap-2 px-4 py-3 text-xs sm:flex-row sm:items-start"
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                  <span className="font-display text-sm font-bold text-ink">{r.id}</span>
                  <span className="capitalize text-muted">
                    {r.source} · {formatRelativeTime(r.createdAt)}
                  </span>
                  {r.immediateLifeThreat && (
                    <span className="rounded-sm border border-critical bg-critical-subtle px-1.5 py-[1px] text-[11px] font-semibold text-critical">
                      Life threat
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-ink">{r.title}</p>
                <p className="text-muted">{r.description}</p>
                <p className="tabular-nums text-muted">
                  {r.peopleAffected} people · {r.vulnerableCount} vulnerable ·{" "}
                  {(r.waterDepthCm / 100).toFixed(1)} m water ·{" "}
                  {r.needs.map((n) => NEED_LABELS[n]).join(", ")}
                </p>
              </div>
              <div className="shrink-0">
                {r.status !== "verified" ? (
                  <button
                    type="button"
                    onClick={() =>
                      actions.setReportStatus(
                        r.id,
                        "verified",
                        `Verified on ${zone.id} page.`
                      )
                    }
                    className="rounded-sm border border-water bg-water px-2.5 py-1.5 text-xs font-medium text-panel hover:bg-accent-solid-hover"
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
                    className="rounded-sm border border-rule bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-low-solid"
                  >
                    Verified
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
