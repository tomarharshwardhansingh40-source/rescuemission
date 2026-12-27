"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { useDutyClock } from "@/components/AppShell";
import { PRIORITY_META, shortZoneLabel } from "@/lib/ui";
import { formatRelativeTime } from "@/lib/format";

export function ZonesPage() {
  const { state, actions } = useRescueStore();
  const { elapsedSessionMinutes } = useDutyClock();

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
    <div className="mx-auto max-w-[1280px] space-y-4 px-3.5 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Ranked zones</h1>
          <p className="text-xs text-muted">
            Scored out of 100: Threat to life 35 · People affected 20 · Vulnerable 15 ·
            Hazard 15 · Access 10 · Time without help 5. A verified life-threatening report
            marks a zone Critical.
          </p>
        </div>
        <span className="font-display text-sm font-semibold tabular-nums text-muted">
          {state.zones.length} zones
        </span>
      </div>

      <section className="overflow-hidden rounded-sm border border-rule bg-panel">
        <div className="hidden grid-cols-[40px_1.6fr_96px_96px_110px_86px_120px] items-center gap-3 border-b border-rule bg-canvas px-4 py-1.5 text-xs font-medium text-muted md:grid">
          <span>Rank</span>
          <span>Zone &amp; top reason</span>
          <span className="text-right">People at risk</span>
          <span className="text-right">Last report</span>
          <span>Status</span>
          <span className="text-right">Score</span>
          <span className="text-right">Action</span>
        </div>

        <div className="divide-y divide-rule">
          {state.zones.map((zone, idx) => {
            const p = PRIORITY_META[zone.severity];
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
                className="px-4 py-3 hover:bg-canvas"
              >
                <div className="grid grid-cols-1 items-center gap-2.5 md:grid-cols-[40px_1.6fr_96px_96px_110px_86px_120px] md:gap-3">
                  <span className="font-display text-xl font-bold tabular-nums text-ink">
                    {idx + 1}
                  </span>

                  <div className="min-w-0">
                    <Link
                      href={`/zones/${zone.id}`}
                      className="font-display text-lg font-bold leading-tight text-ink hover:text-water"
                    >
                      {zone.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      {zone.scoreBreakdown.reasons[0]}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs tabular-nums md:block md:text-right">
                    <span className="text-muted md:hidden">People at risk</span>
                    <div>
                      <span className="font-display text-base font-bold text-ink">
                        {zone.estimatedPeopleAffected}
                      </span>
                      <span className="block text-[11px] text-muted">
                        {zone.estimatedVulnerable} vulnerable
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs tabular-nums text-muted md:block md:text-right">
                    <span className="md:hidden">Last report</span>
                    <div>
                      <span>
                        {lastReportIso ? formatRelativeTime(lastReportIso) : "none"}
                      </span>
                      {isCritical && (
                        <span className="block font-semibold text-critical">
                          Wait {waitMinutes}m
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <span
                      className={`rounded-sm border px-1.5 py-[1px] text-xs font-semibold ${p.badgeClass}`}
                    >
                      {p.label}
                    </span>
                    {zone.isSilentZone && (
                      <button
                        type="button"
                        onClick={() => actions.flagSilentZoneCheck(zone.id)}
                        className="rounded-sm border border-warning bg-high-subtle px-1.5 py-[1px] text-[11px] font-semibold text-warning-ink hover:bg-high-solid"
                      >
                        Check now
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between tabular-nums md:block md:text-right">
                    <span className="text-xs text-muted md:hidden">Score</span>
                    <div>
                      <span
                        className="font-display text-2xl font-bold leading-none"
                        style={{ color: p.textHex }}
                      >
                        {zone.score}
                      </span>
                      <span className="ml-0.5 text-xs text-muted">/ 100</span>
                    </div>
                  </div>

                  <div className="md:text-right">
                    <Link
                      href={`/zones/${zone.id}`}
                      className="inline-flex items-center gap-1 rounded-sm border border-water px-2.5 py-1.5 text-xs font-medium text-water hover:bg-water-wash"
                    >
                      Open {shortZoneLabel(zone.id)}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                {isCritical && (
                  <div
                    className="mt-2.5 h-[5px] w-full overflow-hidden rounded-[2px] bg-canvas"
                    title={`Waiting ${waitMinutes} minutes without help`}
                  >
                    <div
                      className="h-full border-r-2 border-critical-solid-hover bg-critical"
                      style={{ width: `${waitPct}%` }}
                    />
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
