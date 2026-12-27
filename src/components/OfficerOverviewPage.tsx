"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { useDutyClock } from "@/components/AppShell";
import { PRIORITY_META, shortZoneLabel } from "@/lib/ui";
import { RESOURCE_TYPE_LABELS } from "@/lib/format";
import { RescueMap } from "@/components/RescueMap";

export function OfficerOverviewPage() {
  const { state, actions } = useRescueStore();
  const { elapsedSessionMinutes } = useDutyClock();
  const [showMap, setShowMap] = useState(false);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const activeReports = state.reports.filter(
      (r) => r.status !== "merged" && r.status !== "duplicate"
    );
    return {
      criticalCount: state.zones.filter((z) => z.severity === "critical").length,
      peopleAtRisk: activeReports.reduce((sum, r) => sum + r.peopleAffected, 0),
      openAlerts: state.alerts.filter((a) => a.status !== "acknowledged").length,
      freeUnits: state.resources.filter((r) => r.status === "available").length,
    };
  }, [state]);

  const topThree = useMemo(() => state.zones.slice(0, 3), [state.zones]);
  const pendingApprovals = useMemo(
    () => state.recommendations.filter((r) => r.status === "pending"),
    [state.recommendations]
  );

  return (
    <div className="mx-auto max-w-[920px] space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* 1. Current situation in ONE clear sentence */}
      <section className="space-y-2 border-b border-rule pb-6">
        <p className="text-sm font-medium text-muted">Current situation</p>
        <h1 className="font-display text-3xl font-bold leading-snug text-ink sm:text-4xl">
          {summary.criticalCount} area{summary.criticalCount === 1 ? " is" : "s are"}{" "}
          <span className="text-critical">Critical</span>, {summary.peopleAtRisk} people
          need help, and {pendingApprovals.length} approval
          {pendingApprovals.length === 1 ? " is" : "s are"} waiting.
        </h1>
      </section>

      {/* 2. Top 3 urgent areas */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            Top 3 urgent areas
          </h2>
          <Link
            href="/zones"
            className="inline-flex items-center gap-1 text-sm font-medium text-water hover:underline"
          >
            See all 8 areas
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="divide-y divide-rule rounded-sm border border-rule bg-panel">
          {topThree.map((zone, idx) => {
            const p = PRIORITY_META[zone.severity];
            const isCritical = zone.severity === "critical";
            const waitMinutes = zone.minutesWithoutHelp + elapsedSessionMinutes;
            const waitPct = Math.min(
              100,
              Math.max(12, Math.round((waitMinutes / 180) * 100))
            );

            return (
              <Link
                key={zone.id}
                href={`/zones/${zone.id}`}
                className="block px-4 py-4 transition-colors hover:bg-[#F5F8F9] sm:px-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display text-xl font-bold tabular-nums text-muted">
                        {idx + 1}
                      </span>
                      <span className="font-display text-2xl font-bold leading-tight text-ink">
                        {zone.name}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-sm tabular-nums">
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-xs font-semibold ${p.badgeClass}`}
                      >
                        {p.label}
                      </span>
                      <span className="text-ink">
                        {zone.estimatedPeopleAffected} people
                      </span>
                      {zone.isSilentZone && (
                        <span className="rounded-sm border border-warning bg-[#FDF5E1] px-2 py-0.5 text-xs font-semibold text-warning-ink">
                          Check now
                        </span>
                      )}
                      {isCritical && (
                        <span className="font-medium text-critical">
                          Waiting {waitMinutes} min
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <span
                      className="font-display text-3xl font-bold leading-none"
                      style={{ color: p.textHex }}
                    >
                      {zone.score}
                    </span>
                    <span className="block text-xs text-muted">out of 100</span>
                  </div>
                </div>

                {isCritical && (
                  <div
                    className="mt-3 h-[5px] w-full overflow-hidden rounded-[2px] bg-canvas"
                    title={`Waiting ${waitMinutes} minutes without help`}
                  >
                    <div
                      className="h-full border-r-2 border-[#7E1616] bg-critical"
                      style={{ width: `${waitPct}%` }}
                    />
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Pending approvals (one main action per row) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            Pending approvals ({pendingApprovals.length})
          </h2>
          <Link
            href="/alerts"
            className="inline-flex items-center gap-1 text-sm font-medium text-water hover:underline"
          >
            All alerts &amp; history
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {pendingApprovals.length === 0 ? (
          <div className="rounded-sm border border-rule bg-panel px-5 py-6 text-base text-muted">
            No approvals waiting right now.
          </div>
        ) : (
          <div className="divide-y divide-rule rounded-sm border border-rule bg-panel">
            {pendingApprovals.slice(0, 4).map((rec) => (
              <div
                key={rec.id}
                className="flex flex-col justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-base font-semibold text-ink">
                    {rec.resourceName} to {rec.zoneName}
                  </p>
                  <p className="text-sm tabular-nums text-muted">
                    {RESOURCE_TYPE_LABELS[rec.resourceType]} · {rec.distanceKm} km away ·
                    ETA {rec.estimatedEtaMinutes} min
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    actions.decideRecommendation(
                      rec.id,
                      "approved",
                      `Approved sending ${rec.resourceName} to ${shortZoneLabel(rec.zoneId)}.`
                    )
                  }
                  className="shrink-0 rounded-sm border border-water bg-water px-4 py-2.5 text-sm font-semibold text-panel hover:bg-[#245974]"
                >
                  Send {RESOURCE_TYPE_LABELS[rec.resourceType].toLowerCase()} to{" "}
                  {shortZoneLabel(rec.zoneId)}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Secondary details tucked behind a click */}
      <section className="space-y-3 border-t border-rule pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="inline-flex items-center gap-2 rounded-sm border border-rule bg-panel px-4 py-2.5 text-sm font-medium text-ink hover:bg-canvas"
          >
            {showMap ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
            {showMap ? "Hide district map" : "Show district map"}
          </button>

          <Link
            href="/complaints/officer"
            className="text-sm font-medium text-water hover:underline"
          >
            Open complaint desk
          </Link>
        </div>

        {showMap && (
          <div className="overflow-hidden rounded-sm border border-rule bg-panel">
            <RescueMap
              zones={state.zones}
              reports={state.reports}
              resources={state.resources}
              selectedZoneId={selectedZoneId}
              onSelectZone={setSelectedZoneId}
              heightClassName="h-[360px] sm:h-[460px]"
            />
          </div>
        )}
      </section>
    </div>
  );
}
