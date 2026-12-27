"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRescueStore } from "@/lib/store";
import { clusterReportsIntoProblemAreas } from "@/lib/clusters";
import { PRIORITY_META, shortZoneLabel } from "@/lib/ui";
import { NEED_LABELS } from "@/lib/format";
import { RegionMap } from "@/components/RegionMap";
import type { ReportNeed } from "@/types/rescue";

const TYPE_OPTIONS: ("all" | ReportNeed)[] = [
  "all",
  "boat",
  "evacuation",
  "medical",
  "water",
  "food",
  "shelter",
  "power",
];

const DISTANCE_OPTIONS = [0.5, 1, 2, 3];

export function AreasPage() {
  const { state } = useRescueStore();
  const [distanceKm, setDistanceKm] = useState(1);
  const [typeFilter, setTypeFilter] = useState<"all" | ReportNeed>("all");

  const areas = useMemo(
    () => clusterReportsIntoProblemAreas(state.reports, state.zones, distanceKm),
    [state.reports, state.zones, distanceKm]
  );

  const filtered = useMemo(
    () =>
      typeFilter === "all"
        ? areas
        : areas.filter((a) => a.problemType === typeFilter),
    [areas, typeFilter]
  );

  const reportCoordsById = useMemo(() => {
    const map = new Map(state.reports.map((r) => [r.id, r.location]));
    return map;
  }, [state.reports]);

  return (
    <div className="mx-auto max-w-[1320px] space-y-5 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            Similar problem areas
          </h1>
          <p className="text-sm text-muted">
            Reports of the same type within {distanceKm} km are grouped into one card.
            Click any card to open that area on the large map.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display text-sm font-semibold tabular-nums text-muted">
            {filtered.length} area{filtered.length === 1 ? "" : "s"}
          </span>
          <Link
            href="/map"
            className="rounded-sm border border-water bg-water px-3.5 py-2 text-xs font-semibold text-panel hover:bg-water-deep"
          >
            Open district map
          </Link>
        </div>
      </div>

      {/* Distance setting & type filters */}
      <section className="flex flex-col gap-3 rounded-sm border border-rule bg-panel p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {TYPE_OPTIONS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-sm border px-2.5 py-1 text-xs font-medium ${
                typeFilter === t
                  ? "border-ink bg-ink text-panel"
                  : "border-rule bg-panel text-ink hover:bg-canvas"
              }`}
            >
              {t === "all" ? "All types" : NEED_LABELS[t]}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
          Grouping distance
          <select
            value={distanceKm}
            onChange={(e) => setDistanceKm(Number(e.target.value))}
            className="rounded-sm border border-rule bg-panel px-2.5 py-1 text-xs tabular-nums text-ink"
          >
            {DISTANCE_OPTIONS.map((d) => (
              <option key={d} value={d}>
                Within {d} km
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* One card per problem area with lazy non-draggable mini map */}
      {filtered.length === 0 ? (
        <div className="rounded-sm border border-rule bg-panel p-8 text-center text-sm text-muted">
          No problem areas match this type filter.
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((area) => {
            const meta = PRIORITY_META[area.priority];
            const pts = area.reportIds
              .map((id) => reportCoordsById.get(id))
              .filter((p): p is { lat: number; lng: number } => Boolean(p));
            const mapHref = `/map?area=${encodeURIComponent(
              area.id
            )}&lat=${area.center.lat.toFixed(5)}&lng=${area.center.lng.toFixed(
              5
            )}&dist=${distanceKm}`;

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
                  heightClassName="h-[155px]"
                />

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-lg font-bold text-ink">
                        {NEED_LABELS[area.problemType]}
                      </span>
                      <span
                        className={`rounded-sm border px-1.5 py-[1px] text-xs font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <p className="text-xs text-muted">
                      {shortZoneLabel(area.zoneId)} · {area.zoneName}
                    </p>

                    <p className="text-sm tabular-nums text-ink">
                      <strong>{area.reportCount}</strong> report
                      {area.reportCount === 1 ? "" : "s"} ·{" "}
                      <strong>{area.peopleAffected}</strong> people affected
                    </p>
                  </div>

                  <div className="border-t border-rule pt-2.5 text-xs">
                    <span className="text-muted">Next action: </span>
                    <span className="font-semibold text-ink">{area.nextAction}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}
