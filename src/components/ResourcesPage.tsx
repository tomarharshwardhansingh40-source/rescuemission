"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRescueStore } from "@/lib/store";
import { shortZoneLabel } from "@/lib/ui";
import { RESOURCE_TYPE_LABELS } from "@/lib/format";
import type { ResourceStatus, ResourceType } from "@/types/rescue";

const STATUS_BADGE: Record<ResourceStatus, string> = {
  available: "border-water bg-[#EBF3F7] text-water",
  assigned: "border-warning bg-[#FDF5E1] text-warning-ink",
  en_route: "border-warning bg-[#FDF5E1] text-warning-ink",
  deployed: "border-ink bg-ink text-panel",
  maintenance: "border-rule bg-canvas text-muted",
};

const STATUS_TEXT: Record<ResourceStatus, string> = {
  available: "Available",
  assigned: "Assigned",
  en_route: "En route",
  deployed: "Deployed",
  maintenance: "Maintenance",
};

export function ResourcesPage() {
  const { state, actions } = useRescueStore();
  const [typeFilter, setTypeFilter] = useState<"all" | ResourceType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "free" | "busy">("all");

  const typeCounts = useMemo(() => {
    const keys: ResourceType[] = ["team", "boat", "ambulance", "supply", "shelter"];
    return keys.map((type) => {
      const subset = state.resources.filter((r) => r.type === type);
      const free = subset.filter((r) => r.status === "available").length;
      return { type, total: subset.length, free };
    });
  }, [state.resources]);

  const filtered = useMemo(() => {
    return state.resources.filter((r) => {
      if (typeFilter !== "all" && r.type !== typeFilter) return false;
      if (statusFilter === "free" && r.status !== "available") return false;
      if (statusFilter === "busy" && r.status === "available") return false;
      return true;
    });
  }, [state.resources, typeFilter, statusFilter]);

  return (
    <div className="mx-auto max-w-[1320px] space-y-4 px-3.5 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Resources</h1>
          <p className="text-xs text-muted">
            Availability across rescue teams, boats, ambulances, supplies and shelters.
            Only available units can be recommended for dispatch.
          </p>
        </div>
        <span className="font-display text-sm font-semibold tabular-nums text-muted">
          {state.resources.filter((r) => r.status === "available").length} free /{" "}
          {state.resources.length} total
        </span>
      </div>

      {/* Category ledger strip */}
      <section className="grid grid-cols-2 divide-x divide-y divide-rule rounded-sm border border-rule bg-panel sm:grid-cols-5 sm:divide-y-0">
        {typeCounts.map((item) => (
          <button
            key={item.type}
            type="button"
            onClick={() =>
              setTypeFilter((prev) => (prev === item.type ? "all" : item.type))
            }
            className={`px-4 py-2.5 text-left transition-colors ${
              typeFilter === item.type ? "bg-[#EBF3F7]" : "hover:bg-[#F5F8F9]"
            }`}
          >
            <p className="text-xs text-muted">{RESOURCE_TYPE_LABELS[item.type]}s</p>
            <p className="font-display text-2xl font-bold leading-tight tabular-nums text-ink">
              {item.free}
              <span className="text-base font-medium text-muted">
                {" "}
                / {item.total} free
              </span>
            </p>
          </button>
        ))}
      </section>

      {/* Filters */}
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
                {key === "all" ? "All" : `${RESOURCE_TYPE_LABELS[key]}s`}
              </button>
            )
          )}
        </div>

        <div className="flex gap-1">
          {(["all", "free", "busy"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-sm border px-2.5 py-1 text-xs font-medium capitalize ${
                statusFilter === st
                  ? "border-water bg-water text-panel"
                  : "border-rule bg-panel text-ink hover:bg-canvas"
              }`}
            >
              {st === "all" ? "All status" : st === "free" ? "Available only" : "Busy / offline"}
            </button>
          ))}
        </div>
      </section>

      {/* Inventory list: stacked rows on mobile (no horizontal scroll), table on desktop */}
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
                <option value="assigned">Assigned</option>
                <option value="en_route">En route</option>
                <option value="deployed">Deployed</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
          </div>
        ))}
      </section>

      <section className="hidden overflow-x-auto rounded-sm border border-rule bg-panel md:block">
        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-rule bg-canvas text-xs font-medium text-muted">
              <th className="px-4 py-2">Unit &amp; callsign</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Staging base</th>
              <th className="px-3 py-2">Capacity</th>
              <th className="px-3 py-2">Severe flood access</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-4 py-2 text-right">Update status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {filtered.map((res) => (
              <tr key={res.id} className="hover:bg-[#F5F8F9]">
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
                <td className="px-3 py-2.5 text-muted">
                  {res.canAccessSevere ? "Yes (high water)" : "Dry edge only"}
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
                    <option value="assigned">Assigned</option>
                    <option value="en_route">En route</option>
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
