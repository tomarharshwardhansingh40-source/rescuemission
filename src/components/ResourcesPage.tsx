"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRescueStore } from "@/lib/store";
import { computeAreaShortages } from "@/lib/clusters";
import { PRIORITY_META, shortZoneLabel } from "@/lib/ui";
import { RESOURCE_TYPE_LABELS } from "@/lib/format";
import type { ResourceStatus, ResourceType } from "@/types/rescue";

const STATUS_BADGE: Record<ResourceStatus, string> = {
  available: "border-resolved-border bg-resolved-solid text-white",
  assigned: "border-high-border bg-high-solid text-high-text",
  en_route: "border-high-border bg-high-solid text-high-text",
  deployed: "border-border-strong bg-bg-sidebar text-text-inverse",
  returning: "border-accent-border bg-accent-subtle text-accent-text",
  maintenance: "border-low-border bg-low-solid text-low-text",
};

const STATUS_TEXT: Record<ResourceStatus, string> = {
  available: "Available",
  assigned: "Dispatched",
  en_route: "Dispatched",
  deployed: "Dispatched",
  returning: "Returning",
  maintenance: "Maintenance",
};

export function ResourcesPage() {
  const { state, actions } = useRescueStore();
  const [typeFilter, setTypeFilter] = useState<"all" | ResourceType>("all");
  const [bucket, setBucket] = useState<"all" | "available" | "dispatched" | "returning">(
    "all"
  );

  const counts = useMemo(() => {
    const available = state.resources.filter((r) => r.status === "available").length;
    const dispatched = state.resources.filter(
      (r) => r.status === "assigned" || r.status === "en_route" || r.status === "deployed"
    ).length;
    const returning = state.resources.filter((r) => r.status === "returning").length;
    const supplies = state.resources.filter((r) => r.type === "supply").length;
    return { available, dispatched, returning, supplies };
  }, [state.resources]);

  const shortages = useMemo(
    () => computeAreaShortages(state.zones, state.reports, state.resources),
    [state.zones, state.reports, state.resources]
  );

  const filtered = useMemo(() => {
    return state.resources.filter((r) => {
      if (typeFilter !== "all" && r.type !== typeFilter) return false;
      if (bucket === "available" && r.status !== "available") return false;
      if (
        bucket === "dispatched" &&
        r.status !== "assigned" &&
        r.status !== "en_route" &&
        r.status !== "deployed"
      ) {
        return false;
      }
      if (bucket === "returning" && r.status !== "returning") return false;
      return true;
    });
  }, [state.resources, typeFilter, bucket]);

  return (
    <div className="mx-auto max-w-[1320px] space-y-5 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Resources</h1>
          <p className="text-sm text-muted">
            Available, dispatched and returning units, supplies, area shortages and the
            nearest free unit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display text-sm font-semibold tabular-nums text-muted">
            {counts.available} available · {counts.dispatched} dispatched ·{" "}
            {counts.returning} returning
          </span>
          <Link
            href="/alerts"
            className="rounded-sm border border-water bg-water px-3.5 py-2 text-xs font-semibold text-panel hover:bg-water-deep"
          >
            Review approvals
          </Link>
        </div>
      </div>

      {/* Availability ledger strip */}
      <section className="grid grid-cols-2 divide-x divide-y divide-rule rounded-sm border border-rule bg-panel sm:grid-cols-4 sm:divide-y-0">
        <button
          type="button"
          onClick={() => setBucket((b) => (b === "available" ? "all" : "available"))}
          className={`px-4 py-2.5 text-left ${
            bucket === "available" ? "bg-water-wash" : "hover:bg-canvas"
          }`}
        >
          <p className="text-xs text-muted">Available</p>
          <p className="font-display text-2xl font-bold tabular-nums text-water">
            {counts.available}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setBucket((b) => (b === "dispatched" ? "all" : "dispatched"))}
          className={`px-4 py-2.5 text-left ${
            bucket === "dispatched" ? "bg-high-subtle" : "hover:bg-canvas"
          }`}
        >
          <p className="text-xs text-muted">Dispatched</p>
          <p className="font-display text-2xl font-bold tabular-nums text-warning-ink">
            {counts.dispatched}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setBucket((b) => (b === "returning" ? "all" : "returning"))}
          className={`px-4 py-2.5 text-left ${
            bucket === "returning" ? "bg-water-wash" : "hover:bg-canvas"
          }`}
        >
          <p className="text-xs text-muted">Returning</p>
          <p className="font-display text-2xl font-bold tabular-nums text-ink">
            {counts.returning}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setTypeFilter((t) => (t === "supply" ? "all" : "supply"))}
          className={`px-4 py-2.5 text-left ${
            typeFilter === "supply" ? "bg-water-wash" : "hover:bg-canvas"
          }`}
        >
          <p className="text-xs text-muted">Supply caches</p>
          <p className="font-display text-2xl font-bold tabular-nums text-ink">
            {counts.supplies}
          </p>
        </button>
      </section>

      {/* Shortages per area + nearest free unit */}
      <section className="rounded-sm border border-rule bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-2.5">
          <h2 className="font-display text-lg font-bold text-ink">
            Shortages per area ({shortages.length})
          </h2>
          <span className="text-xs text-muted">
            Areas with reported needs not yet assigned a unit
          </span>
        </div>

        {shortages.length === 0 ? (
          <p className="px-4 py-4 text-xs text-muted">
            Every area with active needs currently has matching units assigned.
          </p>
        ) : (
          <div className="divide-y divide-rule">
            {shortages.map((sh) => {
              const p = PRIORITY_META[sh.severity];
              return (
                <div
                  key={sh.zoneId}
                  className="flex flex-col justify-between gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/zones/${sh.zoneId}`}
                        className="font-display text-base font-bold text-ink hover:text-water"
                      >
                        {shortZoneLabel(sh.zoneId)} · {sh.zoneName}
                      </Link>
                      <span
                        className={`rounded-sm border px-1.5 py-[1px] text-[11px] font-semibold ${p.badgeClass}`}
                      >
                        {p.label}
                      </span>
                    </div>
                    <p className="text-muted">
                      Short:{" "}
                      <strong className="text-ink">
                        {sh.missingNeeds
                          .map(
                            (m) =>
                              RESOURCE_TYPE_LABELS[m as ResourceType] ?? m
                          )
                          .join(", ")}
                      </strong>
                    </p>
                  </div>

                  <div className="text-left tabular-nums sm:text-right">
                    {sh.nearestFreeUnit ? (
                      <>
                        <p className="font-semibold text-water">
                          Nearest free: {sh.nearestFreeUnit.name}
                        </p>
                        <p className="text-muted">
                          {sh.nearestDistanceKm} km away ·{" "}
                          {RESOURCE_TYPE_LABELS[sh.nearestFreeUnit.type]}
                        </p>
                      </>
                    ) : (
                      <p className="font-semibold text-critical">
                        No matching free unit left
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Type Filters */}
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rule bg-panel p-3">
        <div className="flex flex-wrap gap-1">
          {(["all", "team", "boat", "ambulance", "supply", "shelter"] as const).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`rounded-sm border px-2.5 py-1 text-xs font-medium ${
                  typeFilter === key
                    ? "border-ink bg-ink text-panel"
                    : "border-rule bg-panel text-ink hover:bg-canvas"
                }`}
              >
                {key === "all"
                  ? "All types"
                  : key === "supply"
                  ? "Supplies"
                  : `${RESOURCE_TYPE_LABELS[key]}s`}
              </button>
            )
          )}
        </div>
        {bucket !== "all" && (
          <button
            type="button"
            onClick={() => setBucket("all")}
            className="text-xs font-medium text-water hover:underline"
          >
            Clear status filter
          </button>
        )}
      </section>

      {/* Stacked mobile rows (zero horizontal scrolling at 360px) */}
      <section className="divide-y divide-rule rounded-sm border border-rule bg-panel md:hidden">
        {filtered.map((res) => (
          <div key={res.id} className="space-y-2 p-3.5 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{res.name}</p>
                <p className="text-xs text-muted">
                  {RESOURCE_TYPE_LABELS[res.type]} · {res.capacity} {res.capacityUnit}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-sm border px-1.5 py-[1px] text-xs font-semibold ${
                  STATUS_BADGE[res.status]
                }`}
              >
                {STATUS_TEXT[res.status]}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="truncate">{res.baseName}</span>
              <select
                aria-label={`Change status for ${res.name}`}
                value={res.status}
                onChange={(e) =>
                  actions.updateResourceStatus(
                    res.id,
                    e.target.value as ResourceStatus
                  )
                }
                className="rounded-sm border border-rule bg-panel px-2 py-1 text-xs text-ink"
              >
                <option value="available">Available</option>
                <option value="en_route">Dispatched</option>
                <option value="returning">Returning</option>
                <option value="deployed">Deployed</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
          </div>
        ))}
      </section>

      {/* Desktop inventory table */}
      <section className="hidden overflow-x-auto rounded-sm border border-rule bg-panel md:block">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-rule bg-canvas text-xs font-medium text-muted">
              <th className="px-4 py-2">Unit &amp; callsign</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Staging base</th>
              <th className="px-3 py-2">Capacity</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-4 py-2 text-right">Update status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {filtered.map((res) => (
              <tr key={res.id} className="hover:bg-canvas">
                <td className="px-4 py-2.5">
                  <p className="font-semibold text-ink">{res.name}</p>
                  <p className="tabular-nums text-[11px] text-muted">
                    {res.callsign} · {res.agency}
                  </p>
                </td>
                <td className="px-3 py-2.5 text-ink">
                  {RESOURCE_TYPE_LABELS[res.type]}
                </td>
                <td className="px-3 py-2.5 text-ink">
                  {res.baseName}
                  {res.assignedZoneId && (
                    <Link
                      href={`/zones/${res.assignedZoneId}`}
                      className="ml-2 rounded-sm border border-rule bg-canvas px-1.5 py-[1px] text-[11px] font-medium text-water hover:underline"
                    >
                      {shortZoneLabel(res.assignedZoneId)}
                    </Link>
                  )}
                </td>
                <td className="px-3 py-2.5 tabular-nums text-ink">
                  {res.capacity} {res.capacityUnit}
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`rounded-sm border px-1.5 py-[1px] text-[11px] font-semibold ${
                      STATUS_BADGE[res.status]
                    }`}
                  >
                    {STATUS_TEXT[res.status]}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <select
                    aria-label={`Change status for ${res.name}`}
                    value={res.status}
                    onChange={(e) =>
                      actions.updateResourceStatus(
                        res.id,
                        e.target.value as ResourceStatus
                      )
                    }
                    className="rounded-sm border border-rule bg-panel px-2 py-1 text-xs text-ink"
                  >
                    <option value="available">Available</option>
                    <option value="en_route">Dispatched</option>
                    <option value="returning">Returning</option>
                    <option value="deployed">Deployed</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
