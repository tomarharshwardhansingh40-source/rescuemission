"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { useDutyClock } from "@/components/AppShell";
import { PRIORITY_META, shortZoneLabel } from "@/lib/ui";
import { formatRelativeTime } from "@/lib/format";
import { RescueMap } from "@/components/RescueMap";

export function OverviewPage() {
  const { state } = useRescueStore();
  const { elapsedSessionMinutes } = useDutyClock();
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const keyNumbers = useMemo(() => {
    const activeReports = state.reports.filter(
      (r) => r.status !== "merged" && r.status !== "duplicate"
    );
    return {
      criticalZones: state.zones.filter((z) => z.severity === "critical").length,
      peopleAtRisk: activeReports.reduce((sum, r) => sum + r.peopleAffected, 0),
      activeReports: activeReports.length,
      freeUnits: state.resources.filter((r) => r.status === "available").length,
      busyUnits: state.resources.filter(
        (r) => r.status === "en_route" || r.status === "deployed" || r.status === "assigned"
      ).length,
      unackedAlerts: state.alerts.filter((a) => a.status !== "acknowledged").length,
    };
  }, [state]);

  const topFive = useMemo(() => state.zones.slice(0, 5), [state.zones]);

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

  return (
    <div className="flex flex-col">
      {/* Flat key-numbers ledger strip (not rounded stat cards) */}
      <section
        aria-label="Key numbers"
        className="grid grid-cols-2 divide-x divide-y divide-rule border-b border-rule bg-panel sm:grid-cols-5 sm:divide-y-0"
      >
        <div className="px-4 py-2.5">
          <p className="text-xs text-muted">Critical zones</p>
          <p className="font-display text-2xl font-bold leading-tight tabular-nums text-critical">
            {keyNumbers.criticalZones}
          </p>
        </div>
        <div className="px-4 py-2.5">
          <p className="text-xs text-muted">People at risk</p>
          <p className="font-display text-2xl font-bold leading-tight tabular-nums text-ink">
            {keyNumbers.peopleAtRisk}
          </p>
        </div>
        <div className="px-4 py-2.5">
          <p className="text-xs text-muted">Active reports</p>
          <p className="font-display text-2xl font-bold leading-tight tabular-nums text-ink">
            {keyNumbers.activeReports}
          </p>
        </div>
        <div className="px-4 py-2.5">
          <p className="text-xs text-muted">Free / busy units</p>
          <p className="font-display text-2xl font-bold leading-tight tabular-nums text-water">
            {keyNumbers.freeUnits}
            <span className="text-base font-medium text-muted">
              {" "}
              / {keyNumbers.busyUnits}
            </span>
          </p>
        </div>
        <div className="col-span-2 px-4 py-2.5 sm:col-span-1">
          <p className="text-xs text-muted">Unacked alerts</p>
          <p className="font-display text-2xl font-bold leading-tight tabular-nums text-warning-ink">
            {keyNumbers.unackedAlerts}
          </p>
        </div>
      </section>

      {/* Main split: Map fills most of the screen; Top 5 urgent zones left (below on mobile) */}
      <div className="flex flex-col lg:h-[calc(100vh-116px)] lg:min-h-[540px] lg:flex-row">
        {/* Top 5 urgent zones */}
        <section
          aria-label="Top 5 urgent zones"
          className="order-2 flex w-full shrink-0 flex-col border-t border-rule bg-panel lg:order-1 lg:w-[360px] lg:border-r lg:border-t-0 xl:w-[388px]"
        >
          <div className="flex items-center justify-between border-b border-rule px-3.5 py-2.5">
            <div>
              <h1 className="font-display text-lg font-bold leading-tight text-ink">
                Top 5 urgent zones
              </h1>
              <p className="text-xs text-muted">
                Bar tracks critical wait time without help
              </p>
            </div>
            <Link
              href="/zones"
              className="inline-flex items-center gap-1 text-xs font-medium text-water hover:underline"
            >
              All 8
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-[20px_minmax(0,1fr)_44px_48px] items-center gap-2 border-b border-rule bg-canvas px-3.5 py-1 text-[11px] font-medium text-muted">
            <span>#</span>
            <span>Zone &amp; status</span>
            <span className="text-right">Risk</span>
            <span className="text-right">Score</span>
          </div>

          <div className="flex-1 divide-y divide-rule overflow-y-auto">
            {topFive.map((zone, idx) => {
              const p = PRIORITY_META[zone.severity];
              const isSelected = selectedZoneId === zone.id;
              const isCritical = zone.severity === "critical";
              const waitMinutes = zone.minutesWithoutHelp + elapsedSessionMinutes;
              const waitPct = Math.min(
                100,
                Math.max(12, Math.round((waitMinutes / 180) * 100))
              );
              const lastReportIso = lastReportByZone.get(zone.id);

              return (
                <motion.div
                  layout="position"
                  transition={{ duration: 0.22 }}
                  key={zone.id}
                  className={`relative px-3.5 py-3 transition-colors ${
                    isSelected ? "bg-[#EBF3F7]" : "bg-panel hover:bg-[#F5F8F9]"
                  }`}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[3px] bg-water"
                    />
                  )}
                  <div className="grid grid-cols-[20px_minmax(0,1fr)_44px_48px] items-start gap-2">
                    <span className="font-display text-lg font-bold leading-none tabular-nums text-ink">
                      {idx + 1}
                    </span>

                    <div className="min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={() => setSelectedZoneId(zone.id)}
                        className="block w-full truncate text-left font-display text-[17px] font-semibold leading-tight text-ink hover:text-water"
                      >
                        {zone.name}
                      </button>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span
                          className={`rounded-sm border px-1.5 py-[1px] font-semibold leading-tight ${p.badgeClass}`}
                        >
                          {p.label}
                        </span>
                        {zone.isSilentZone && (
                          <span className="rounded-sm border border-warning bg-[#FDF5E1] px-1.5 py-[1px] font-semibold leading-tight text-warning-ink">
                            Check now
                          </span>
                        )}
                        {zone.hasConfirmedLifeThreat && (
                          <span className="font-semibold text-critical">Life threat</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums text-muted">
                        <span>
                          Last:{" "}
                          {lastReportIso ? formatRelativeTime(lastReportIso) : "none"}
                        </span>
                        {isCritical && (
                          <span className="font-semibold text-critical">
                            Wait {waitMinutes}m
                          </span>
                        )}
                        <Link
                          href={`/zones/${zone.id}`}
                          className="font-medium text-water hover:underline"
                        >
                          Open {shortZoneLabel(zone.id)}
                        </Link>
                      </div>
                    </div>

                    <div className="text-right tabular-nums">
                      <div className="font-display text-base font-bold leading-none text-ink">
                        {zone.estimatedPeopleAffected}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted">people</div>
                    </div>

                    <div className="text-right tabular-nums">
                      <div
                        className="font-display text-xl font-bold leading-none"
                        style={{ color: p.textHex }}
                      >
                        {zone.score}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted">/ 100</div>
                    </div>
                  </div>

                  {isCritical && (
                    <div
                      className="mt-2 h-[5px] w-full overflow-hidden rounded-[2px] bg-canvas"
                      title={`Waiting ${waitMinutes} minutes without help`}
                    >
                      <motion.div
                        initial={false}
                        animate={{ width: `${waitPct}%` }}
                        transition={{ duration: 0.35 }}
                        className="h-full border-r-2 border-[#7E1616] bg-critical"
                      />
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule bg-canvas px-3.5 py-2 text-xs">
            <Link href="/reports" className="font-medium text-water hover:underline">
              Log SOS report
            </Link>
            <Link href="/alerts" className="font-medium text-water hover:underline">
              Review alerts ({keyNumbers.unackedAlerts})
            </Link>
          </div>
        </section>

        {/* Light survey map */}
        <section
          aria-label="Indore district survey map"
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
        </section>
      </div>
    </div>
  );
}
