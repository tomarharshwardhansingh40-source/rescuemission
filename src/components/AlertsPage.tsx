"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRescueStore } from "@/lib/store";
import { useDutyClock } from "@/components/AppShell";
import { PRIORITY_META, shortZoneLabel } from "@/lib/ui";
import { RESOURCE_TYPE_LABELS, formatTimeIST } from "@/lib/format";

export function AlertsPage() {
  const { state, actions } = useRescueStore();
  const { nowMs, sessionStartMs } = useDutyClock();
  const [filter, setFilter] = useState<"all" | "unacked" | "escalated" | "acked">("all");
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [showHistory, setShowHistory] = useState(false);

  const pendingRecs = useMemo(
    () => state.recommendations.filter((r) => r.status === "pending"),
    [state.recommendations]
  );

  const filteredAlerts = useMemo(() => {
    return state.alerts.filter((a) => {
      if (filter === "unacked") return a.status !== "acknowledged";
      if (filter === "escalated") return a.status === "escalated";
      if (filter === "acked") return a.status === "acknowledged";
      return true;
    });
  }, [state.alerts, filter]);

  return (
    <div className="mx-auto max-w-[1380px] space-y-4 px-3.5 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            Alerts &amp; approvals
          </h1>
          <p className="text-xs text-muted">
            Approve or reject pending dispatch recommendations, acknowledge authority
            alerts (auto-escalates after 30 seconds), and review the duty history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display text-sm font-semibold tabular-nums text-muted">
            {pendingRecs.length} pending approvals ·{" "}
            {state.alerts.filter((a) => a.status !== "acknowledged").length} open alerts
          </span>
          <Link
            href="/silent"
            className="rounded-sm border border-water bg-water px-3.5 py-2 text-xs font-semibold text-panel hover:bg-water-deep"
          >
            Check silent zones
          </Link>
        </div>
      </div>

      {/* Pending Dispatch Approvals */}
      <section className="rounded-sm border border-rule bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-2.5">
          <h2 className="font-display text-lg font-bold text-ink">
            Pending dispatch approvals ({pendingRecs.length})
          </h2>
          <span className="text-xs text-muted">
            Only available units are recommended
          </span>
        </div>

        {pendingRecs.length === 0 ? (
          <p className="px-4 py-4 text-xs text-muted">
            No pending dispatch recommendations. Open a zone page to request a fresh
            recommendation.
          </p>
        ) : (
          <div className="divide-y divide-rule">
            {pendingRecs.map((rec) => {
              const p = PRIORITY_META[rec.zoneSeverity];
              const reasonVal = rejectReasons[rec.id] ?? "";
              return (
                <div
                  key={rec.id}
                  className="flex flex-col gap-3 px-4 py-3 text-xs lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      <Link
                        href={`/zones/${rec.zoneId}`}
                        className="font-display text-sm font-bold text-water hover:underline"
                      >
                        {shortZoneLabel(rec.zoneId)} · {rec.zoneName}
                      </Link>
                      <span
                        className={`rounded-sm border px-1.5 py-[1px] text-[11px] font-semibold ${p.badgeClass}`}
                      >
                        {p.label} ({rec.zoneScore})
                      </span>
                      <span className="text-muted">
                        {RESOURCE_TYPE_LABELS[rec.resourceType]} · {rec.distanceKm} km ·
                        ETA {rec.estimatedEtaMinutes} min
                      </span>
                    </div>
                    <p className="font-semibold text-ink">
                      Assign {rec.resourceName} to {rec.zoneName}
                    </p>
                    <p className="text-muted">{rec.rationale}</p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <input
                      value={reasonVal}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({ ...prev, [rec.id]: e.target.value }))
                      }
                      placeholder="Optional note / reason"
                      className="w-44 rounded-sm border border-rule bg-panel px-2 py-1.5 text-xs text-ink"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        actions.decideRecommendation(
                          rec.id,
                          "approved",
                          reasonVal.trim() ||
                            `Approved sending ${rec.resourceName} to ${shortZoneLabel(
                              rec.zoneId
                            )}.`
                        )
                      }
                      className="rounded-sm border border-ink bg-ink px-3 py-1.5 text-xs font-medium text-panel hover:bg-accent-solid-hover"
                    >
                      Send {RESOURCE_TYPE_LABELS[rec.resourceType].toLowerCase()} to{" "}
                      {shortZoneLabel(rec.zoneId)}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        actions.decideRecommendation(
                          rec.id,
                          "rejected",
                          reasonVal.trim() || "Rejected from Alerts page."
                        )
                      }
                      className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-critical hover:bg-critical-subtle"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Alerts list + collapsible Duty history */}
      <section className="rounded-sm border border-rule bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-2.5">
          <h2 className="font-display text-lg font-bold text-ink">
            Alert status ({filteredAlerts.length})
          </h2>
          <div className="flex flex-wrap gap-1">
            {(["all", "unacked", "escalated", "acked"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded-sm border px-2 py-1 text-xs font-medium ${
                  filter === k
                    ? "border-ink bg-ink text-panel"
                    : "border-rule bg-panel text-ink hover:bg-canvas"
                }`}
              >
                {k === "all"
                  ? "All"
                  : k === "unacked"
                  ? "Open"
                  : k === "escalated"
                  ? "Escalated"
                  : "Acknowledged"}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-rule">
          {filteredAlerts.map((alert) => {
            const createdMs = new Date(alert.createdAt).getTime();
            const isSessionAlert = createdMs >= sessionStartMs - 2000;
            const elapsedSec = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
            const remainingSec = Math.max(0, 30 - elapsedSec);
            const isUnacked =
              alert.status === "delivered" || alert.status === "pending";
            const isEscalated = alert.status === "escalated";

            return (
              <div
                key={alert.id}
                className={`flex flex-col justify-between gap-2 px-4 py-3 text-xs sm:flex-row sm:items-start ${
                  isEscalated ? "border-l-[3px] border-l-critical bg-critical-subtle" : ""
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                    <span className="font-semibold text-ink">
                      {alert.id} ·{" "}
                      <Link
                        href={`/zones/${alert.zoneId}`}
                        className="text-water hover:underline"
                      >
                        {shortZoneLabel(alert.zoneId)}
                      </Link>
                    </span>
                    <span
                      className={`rounded-sm border px-1.5 py-[1px] font-semibold ${
                        alert.status === "acknowledged"
                          ? "border-rule bg-canvas text-muted"
                          : isEscalated
                          ? "border-critical bg-critical text-panel"
                          : "border-warning bg-high-subtle text-warning-ink"
                      }`}
                    >
                      {alert.status === "acknowledged"
                        ? "Acknowledged"
                        : isEscalated
                        ? `Escalated L${alert.escalationLevel}`
                        : alert.status === "pending"
                        ? "Pending"
                        : "Delivered"}
                    </span>
                    {isUnacked && isSessionAlert && remainingSec > 0 && (
                      <span className="font-semibold text-warning-ink">
                        Escalates in {remainingSec}s
                      </span>
                    )}
                    <span className="text-muted">
                      {formatTimeIST(alert.createdAt)} IST
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-ink">{alert.title}</p>
                  <p className="text-muted">{alert.message}</p>
                  {alert.acknowledgedBy && (
                    <p className="text-[11px] text-water">
                      Acknowledged by {alert.acknowledgedBy}
                    </p>
                  )}
                </div>

                {alert.status !== "acknowledged" && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => actions.acknowledgeAlert(alert.id)}
                      className="rounded-sm border border-water bg-water px-2.5 py-1.5 text-xs font-medium text-panel hover:bg-accent-solid-hover"
                    >
                      Acknowledge alert
                    </button>
                    {!isEscalated && (
                      <button
                        type="button"
                        onClick={() => actions.escalateAlert(alert.id)}
                        className="rounded-sm border border-rule bg-panel px-2 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
                      >
                        Escalate now
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Duty history moved behind a click */}
      <section className="rounded-sm border border-rule bg-panel">
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          aria-expanded={showHistory}
          className="flex w-full items-center justify-between px-4 py-3 text-left"
        >
          <span className="font-display text-lg font-bold text-ink">
            Duty history ({state.auditLog.length})
          </span>
          <span className="text-sm font-medium text-water">
            {showHistory ? "Hide history" : "Show history"}
          </span>
        </button>

        {showHistory && (
          <div className="max-h-[520px] divide-y divide-rule overflow-y-auto border-t border-rule">
            {state.auditLog.map((entry) => (
              <div key={entry.id} className="px-4 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-muted">
                  <span className="rounded-sm border border-rule bg-canvas px-1.5 py-[1px] font-medium capitalize text-ink">
                    {entry.category}
                  </span>
                  <span>{formatTimeIST(entry.timestamp)} IST</span>
                </div>
                <p className="mt-1 font-semibold text-ink">{entry.action}</p>
                <p className="text-muted">{entry.details}</p>
                <p className="text-[11px] text-muted">By {entry.actor}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
