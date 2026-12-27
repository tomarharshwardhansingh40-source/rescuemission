"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRescueStore } from "@/lib/store";
import { useDutyClock } from "@/components/AppShell";
import { groupNeighbouringSilentZones } from "@/lib/clusters";
import { shortZoneLabel } from "@/lib/ui";
import { formatTimeIST } from "@/lib/format";
import { MiniMap } from "@/components/MiniMap";

export function SilentZonesPage() {
  const { state, actions } = useRescueStore();
  const { nowMs } = useDutyClock();
  const [demoMode, setDemoMode] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const thresholdMinutes = demoMode ? 2 : 30;

  const groups = useMemo(
    () =>
      groupNeighbouringSilentZones(
        state.zones,
        state.reports,
        thresholdMinutes,
        nowMs
      ),
    [state.zones, state.reports, thresholdMinutes, nowMs]
  );

  const handleRequestCheckTeam = (zoneIds: string[], groupLabel: string) => {
    const primary = zoneIds[0];
    actions.flagSilentZoneCheck(primary);
    setNotice(
      `Check team request created for ${groupLabel} and sent to Alerts for officer approval.`
    );
    window.setTimeout(() => setNotice(null), 5000);
  };

  const handleMarkContacted = (zoneIds: string[], groupLabel: string) => {
    for (const id of zoneIds) {
      actions.markSilentZoneVerified(
        id,
        "Marked contacted from Silent zones page (still monitor until cleared)."
      );
    }
    setNotice(
      `Recorded contact for ${groupLabel}. Keep monitoring incoming rainfall and reports.`
    );
    window.setTimeout(() => setNotice(null), 5000);
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Silent zones</h1>
          <p className="max-w-2xl text-sm text-muted">
            Flood hazard areas with no report or check-in for{" "}
            <strong>{thresholdMinutes} minutes</strong>. Neighbouring silent zones are
            grouped together. Silence never means a zone is safe.
          </p>
        </div>

        <div className="inline-flex overflow-hidden rounded-sm border border-rule bg-panel text-xs">
          <button
            type="button"
            onClick={() => setDemoMode(true)}
            className={`px-3 py-1.5 font-medium ${
              demoMode ? "bg-ink text-panel" : "text-ink hover:bg-canvas"
            }`}
          >
            2 min (demo mode)
          </button>
          <button
            type="button"
            onClick={() => setDemoMode(false)}
            className={`px-3 py-1.5 font-medium ${
              !demoMode ? "bg-ink text-panel" : "text-ink hover:bg-canvas"
            }`}
          >
            30 min (field rule)
          </button>
        </div>
      </div>

      <div className="border-l-[3px] border-warning bg-[#FDF5E1] px-3.5 py-2.5 text-sm text-ink">
        No report does not mean safe. Verify every silent hazard area by patrol or radio
        check before lowering attention.
      </div>

      {notice && (
        <div className="border-l-[3px] border-water bg-[#EBF3F7] px-3.5 py-2.5 text-sm text-ink">
          {notice}{" "}
          <Link href="/alerts" className="font-medium text-water underline">
            Open approvals
          </Link>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="rounded-sm border border-rule bg-panel p-8 text-center text-sm text-muted">
          No hazard areas exceed the {thresholdMinutes}-minute silence threshold right
          now. Continue monitoring incoming reports.
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {groups.map((group) => {
            const label = group.zones.map((z) => shortZoneLabel(z.id)).join(", ");
            const zoneIds = group.zones.map((z) => z.id);
            const pts = group.zones.map((z) => z.center);

            return (
              <article
                key={group.id}
                className="flex flex-col overflow-hidden rounded-sm border border-rule bg-panel"
              >
                <MiniMap
                  center={group.center}
                  radiusMeters={group.radiusMeters}
                  colorHex="#E8A317"
                  points={pts}
                  dashed
                  heightClassName="h-[170px]"
                />

                <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-muted">
                        {group.id} · {label}
                      </span>
                      <span className="rounded-sm border border-warning bg-[#FDF5E1] px-2 py-0.5 text-xs font-semibold text-warning-ink">
                        Needs verification
                      </span>
                    </div>

                    <h2 className="font-display text-2xl font-bold leading-tight text-ink">
                      {group.zones.map((z) => z.name).join(" + ")}
                    </h2>

                    <dl className="grid grid-cols-3 divide-x divide-rule border border-rule bg-canvas text-xs tabular-nums">
                      <div className="px-2.5 py-2">
                        <dt className="text-muted">Population</dt>
                        <dd className="font-display text-lg font-bold text-ink">
                          {group.populationAtRisk}
                        </dd>
                      </div>
                      <div className="px-2.5 py-2">
                        <dt className="text-muted">Time silent</dt>
                        <dd className="font-display text-lg font-bold text-warning-ink">
                          {group.maxMinutesSilent} min
                        </dd>
                      </div>
                      <div className="px-2.5 py-2">
                        <dt className="text-muted">Last contact</dt>
                        <dd className="font-display text-base font-bold text-ink">
                          {formatTimeIST(group.lastContactIso)} IST
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-rule pt-3">
                    <button
                      type="button"
                      onClick={() => handleRequestCheckTeam(zoneIds, label)}
                      className="rounded-sm border border-ink bg-ink px-3.5 py-2 text-xs font-semibold text-panel hover:bg-[#223845]"
                    >
                      Send a check team (needs approval)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkContacted(zoneIds, label)}
                      className="rounded-sm border border-water bg-panel px-3.5 py-2 text-xs font-medium text-water hover:bg-[#EBF3F7]"
                    >
                      Mark contacted
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
