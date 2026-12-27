"use client";

import React, { useMemo } from "react";
import { useRescueStore } from "@/lib/store";
import { SEMANTIC_COLORS } from "@/lib/color-tokens";
import { NEED_LABELS } from "@/lib/format";
import type { ReportNeed, ResourceType } from "@/types/rescue";

export function AnalysisPage() {
  const { state } = useRescueStore();

  // 1. Reports over time (real timestamps grouped into 20-minute buckets)
  const overTime = useMemo(() => {
    const valid = state.reports
      .map((r) => new Date(r.createdAt).getTime())
      .filter((t) => Number.isFinite(t))
      .sort((a, b) => a - b);
    if (valid.length === 0) return [];
    const minT = valid[0];
    const maxT = Math.max(minT + 60_000, valid[valid.length - 1]);
    const bucketCount = 6;
    const span = (maxT - minT) / bucketCount;
    const buckets = Array.from({ length: bucketCount }, (_, i) => {
      const start = minT + i * span;
      const end = i === bucketCount - 1 ? maxT + 1 : minT + (i + 1) * span;
      const count = valid.filter((t) => t >= start && t < end).length;
      const label = new Date(start).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      return { label, count };
    });
    return buckets;
  }, [state.reports]);

  // 2. Reports by primary problem type
  const byType = useMemo(() => {
    const active = state.reports.filter(
      (r) => r.status !== "merged" && r.status !== "duplicate"
    );
    const allTypes: ReportNeed[] = [
      "evacuation",
      "boat",
      "medical",
      "water",
      "food",
      "shelter",
      "power",
    ];
    return allTypes
      .map((type) => ({
        type,
        label: NEED_LABELS[type],
        count: active.filter((r) => r.needs.includes(type)).length,
      }))
      .sort((a, b) => b.count - a.count);
  }, [state.reports]);

  // 3. Average response / waiting time by priority (real zone minutesWithoutHelp)
  const responseStats = useMemo(() => {
    const levels = ["critical", "high", "moderate", "low"] as const;
    const rows = levels.map((lvl) => {
      const subset = state.zones.filter((z) => z.severity === lvl);
      const avg =
        subset.length > 0
          ? Math.round(
              subset.reduce((s, z) => s + z.minutesWithoutHelp, 0) / subset.length
            )
          : 0;
      return { lvl, avg, count: subset.length };
    });
    const overall =
      state.zones.length > 0
        ? Math.round(
            state.zones.reduce((s, z) => s + z.minutesWithoutHelp, 0) /
              state.zones.length
          )
        : 0;
    return { rows, overall };
  }, [state.zones]);

  // 4. Needs compared with available resources
  const needsVsResources = useMemo(() => {
    const active = state.reports.filter(
      (r) => r.status !== "merged" && r.status !== "duplicate"
    );
    const pairs: { label: string; needsCount: number; availableCount: number; type: ResourceType }[] = [
      {
        label: "Boats",
        needsCount: active.filter((r) => r.needs.includes("boat")).length,
        availableCount: state.resources.filter(
          (r) => r.type === "boat" && r.status === "available"
        ).length,
        type: "boat",
      },
      {
        label: "Teams (evacuation)",
        needsCount: active.filter((r) => r.needs.includes("evacuation")).length,
        availableCount: state.resources.filter(
          (r) => r.type === "team" && r.status === "available"
        ).length,
        type: "team",
      },
      {
        label: "Ambulances (medical)",
        needsCount: active.filter((r) => r.needs.includes("medical")).length,
        availableCount: state.resources.filter(
          (r) => r.type === "ambulance" && r.status === "available"
        ).length,
        type: "ambulance",
      },
      {
        label: "Supplies (water/food/power)",
        needsCount: active.filter(
          (r) =>
            r.needs.includes("water") ||
            r.needs.includes("food") ||
            r.needs.includes("power")
        ).length,
        availableCount: state.resources.filter(
          (r) => r.type === "supply" && r.status === "available"
        ).length,
        type: "supply",
      },
      {
        label: "Shelters",
        needsCount: active.filter((r) => r.needs.includes("shelter")).length,
        availableCount: state.resources.filter(
          (r) => r.type === "shelter" && r.status === "available"
        ).length,
        type: "shelter",
      },
    ];
    return pairs;
  }, [state.reports, state.resources]);

  const maxBucket = Math.max(1, ...overTime.map((b) => b.count));
  const peakBucket = overTime.reduce(
    (best, b) => (b.count > best.count ? b : best),
    overTime[0] ?? { label: "—", count: 0 }
  );
  const topType = byType[0];
  const maxTypeCount = Math.max(1, ...byType.map((t) => t.count));
  const maxResp = Math.max(1, ...responseStats.rows.map((r) => r.avg));
  const maxPair = Math.max(
    1,
    ...needsVsResources.map((p) => Math.max(p.needsCount, p.availableCount))
  );
  const biggestGap = [...needsVsResources].sort(
    (a, b) => b.needsCount - b.availableCount - (a.needsCount - a.availableCount)
  )[0];

  return (
    <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Analysis</h1>
          <p className="text-sm text-muted">
            Built directly from live app records ({state.reports.length} reports,{" "}
            {state.zones.length} zones, {state.resources.length} units). Simulated demo
            data.
          </p>
        </div>
        <span className="rounded-sm border border-warning bg-high-subtle px-2 py-0.5 text-xs font-semibold text-warning-ink">
          Demo data
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Chart 1: Reports over time */}
        <section className="flex flex-col justify-between space-y-3 rounded-sm border border-rule bg-panel p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">
              Reports over time
            </h2>
            <span className="text-xs tabular-nums text-muted">IST time buckets</span>
          </div>

          <div className="flex h-[170px] items-end gap-2 border-b border-rule pb-1 pt-4">
            {overTime.map((b, i) => {
              const heightPct = Math.max(4, Math.round((b.count / maxBucket) * 100));
              return (
                <div
                  key={i}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                >
                  <span className="font-display text-xs font-bold tabular-nums text-ink">
                    {b.count}
                  </span>
                  <div
                    className="w-full rounded-sm bg-water"
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[11px] tabular-nums text-muted">
            {overTime.map((b, i) => (
              <span key={i} className="flex-1 text-center">
                {b.label}
              </span>
            ))}
          </div>

          <p className="border-t border-rule pt-2 text-xs text-ink">
            Report volume peaked around <strong>{peakBucket.label} IST</strong> with{" "}
            <strong>{peakBucket.count}</strong> incoming reports in that window.
          </p>
        </section>

        {/* Chart 2: Reports by type */}
        <section className="flex flex-col justify-between space-y-3 rounded-sm border border-rule bg-panel p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">
              Reports by type
            </h2>
            <span className="text-xs text-muted">Active reports (needs overlap)</span>
          </div>

          <div className="space-y-2.5">
            {byType.map((item) => (
              <div key={item.type} className="space-y-1 text-xs">
                <div className="flex justify-between tabular-nums">
                  <span className="font-medium text-ink">{item.label}</span>
                  <span className="text-muted">{item.count}</span>
                </div>
                <div className="h-[8px] w-full bg-canvas">
                  <div
                    className="h-full bg-ink"
                    style={{
                      width: `${Math.round((item.count / maxTypeCount) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="border-t border-rule pt-2 text-xs text-ink">
            <strong>{topType?.label ?? "Evacuation"}</strong> is the most requested need
            right now, appearing in <strong>{topType?.count ?? 0}</strong> active reports.
          </p>
        </section>

        {/* Chart 3: Average response / wait time */}
        <section className="flex flex-col justify-between space-y-3 rounded-sm border border-rule bg-panel p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">
              Average wait / response time
            </h2>
            <span className="font-display text-base font-bold tabular-nums text-critical">
              {responseStats.overall} min avg
            </span>
          </div>

          <div className="space-y-3">
            {responseStats.rows.map((row) => (
              <div key={row.lvl} className="space-y-1 text-xs">
                <div className="flex justify-between tabular-nums">
                  <span className="font-medium capitalize text-ink">
                    {row.lvl} ({row.count} zone{row.count === 1 ? "" : "s"})
                  </span>
                  <span className="text-muted">{row.avg} min</span>
                </div>
                <div className="h-[10px] w-full bg-canvas">
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.round((row.avg / maxResp) * 100)}%`,
                      backgroundColor:
                        row.lvl === "critical"
                          ? SEMANTIC_COLORS.criticalSolid
                          : row.lvl === "high"
                          ? SEMANTIC_COLORS.highSolid
                          : row.lvl === "moderate"
                          ? SEMANTIC_COLORS.moderateSolid
                          : SEMANTIC_COLORS.lowSolid,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="border-t border-rule pt-2 text-xs text-ink">
            Critical zones are waiting an average of{" "}
            <strong>{responseStats.rows[0]?.avg ?? 0} minutes</strong> without help,
            compared with <strong>{responseStats.overall} minutes</strong> across the
            whole district.
          </p>
        </section>

        {/* Chart 4: Needs vs available resources */}
        <section className="flex flex-col justify-between space-y-3 rounded-sm border border-rule bg-panel p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">
              Needs vs available units
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 bg-critical" /> Reports needing
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 bg-water" /> Free units
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {needsVsResources.map((p) => (
              <div key={p.label} className="space-y-1 text-xs">
                <div className="flex justify-between tabular-nums">
                  <span className="font-medium text-ink">{p.label}</span>
                  <span className="text-muted">
                    {p.needsCount} needed / {p.availableCount} free
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-[6px] w-full bg-canvas">
                    <div
                      className="h-full bg-critical"
                      style={{
                        width: `${Math.round((p.needsCount / maxPair) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="h-[6px] w-full bg-canvas">
                    <div
                      className="h-full bg-water"
                      style={{
                        width: `${Math.round((p.availableCount / maxPair) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className="border-t border-rule pt-2 text-xs text-ink">
            The widest gap is in <strong>{biggestGap?.label ?? "boats"}</strong>:{" "}
            <strong>{biggestGap?.needsCount ?? 0}</strong> active reports need support
            while <strong>{biggestGap?.availableCount ?? 0}</strong> units are currently
            free.
          </p>
        </section>
      </div>
    </div>
  );
}
