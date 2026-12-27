"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { shortZoneLabel } from "@/lib/ui";
import { NEED_LABELS, formatRelativeTime } from "@/lib/format";
import type { ReportNeed, SeverityLevel, VerificationStatus } from "@/types/rescue";

interface TriagePreview {
  mode: "gemini" | "fallback";
  language: string;
  people: number;
  vulnerablePeople: number;
  needs: string[];
  urgency: SeverityLevel;
  possibleDuplicate: {
    isDuplicate: boolean;
    matchedReportId: string | null;
    reason: string;
  };
  summary: string;
  note: string;
}

const STATUS_STYLE: Record<VerificationStatus, string> = {
  verified: "border-resolved-border bg-resolved-solid text-white",
  unverified: "border-high-border bg-high-solid text-high-text",
  duplicate: "border-rule bg-canvas text-ink",
  merged: "border-rule bg-canvas text-muted",
};

const STATUS_LABEL: Record<VerificationStatus, string> = {
  verified: "Verified",
  unverified: "Unverified",
  duplicate: "Duplicate",
  merged: "Merged",
};

export function ReportsPage() {
  const { state, actions } = useRescueStore();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | VerificationStatus>("all");
  const [zoneFilter, setZoneFilter] = useState("all");

  // SOS add form
  const [sosZoneId, setSosZoneId] = useState(state.zones[0]?.id ?? "Z-01");
  const [sosMessage, setSosMessage] = useState("");
  const [sosPeople, setSosPeople] = useState(6);
  const [sosLifeThreat, setSosLifeThreat] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [triagePreview, setTriagePreview] = useState<TriagePreview | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Per-row duplicate merge selection & disclosure toggle
  const [dupTargetById, setDupTargetById] = useState<Record<string, string>>({});
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const zoneMap = useMemo(() => {
    const map = new Map<string, string>();
    state.zones.forEach((z) => map.set(z.id, z.name));
    return map;
  }, [state.zones]);

  const counts = useMemo(
    () => ({
      all: state.reports.length,
      unverified: state.reports.filter((r) => r.status === "unverified").length,
      verified: state.reports.filter((r) => r.status === "verified").length,
      duplicate: state.reports.filter((r) => r.status === "duplicate").length,
      merged: state.reports.filter((r) => r.status === "merged").length,
    }),
    [state.reports]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.reports.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (zoneFilter !== "all" && r.zoneId !== zoneFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.landmark.toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q)
      );
    });
  }, [state.reports, search, statusFilter, zoneFilter]);

  const handleAnalyze = async () => {
    const message = sosMessage.trim();
    if (!message) return;
    setAnalyzing(true);
    setTriagePreview(null);
    const zone = state.zones.find((z) => z.id === sosZoneId);
    const existingReports = state.reports
      .filter((r) => r.zoneId === sosZoneId && r.status !== "merged")
      .slice(0, 10)
      .map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        peopleAffected: r.peopleAffected,
      }));
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, zoneName: zone?.name, existingReports }),
      });
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as TriagePreview;
      setTriagePreview(data);
      setSosPeople(data.people);
      if (data.urgency === "critical") setSosLifeThreat(true);
    } catch {
      setFeedback("Could not read message automatically. Submit the form directly.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const message = sosMessage.trim();
    if (!message) return;
    const count = Math.max(1, Number(sosPeople) || 1);
    const allowedNeeds: ReportNeed[] = [
      "boat",
      "evacuation",
      "medical",
      "food",
      "water",
      "shelter",
      "power",
    ];
    const parsedNeeds =
      triagePreview && triagePreview.needs.length > 0
        ? triagePreview.needs.filter((n): n is ReportNeed =>
            allowedNeeds.includes(n as ReportNeed)
          )
        : sosLifeThreat
        ? (["boat", "evacuation"] as ReportNeed[])
        : (["evacuation"] as ReportNeed[]);

    actions.addReport({
      zoneId: sosZoneId,
      title:
        triagePreview?.summary ||
        (message.length > 68 ? `${message.slice(0, 65)}...` : message),
      description: message,
      reporterName: "Citizen SOS (Demo)",
      reporterPhone: "Demo Local",
      source: "app",
      landmark: "Submitted from Reports page",
      peopleAffected: count,
      vulnerableCount:
        triagePreview?.vulnerablePeople ?? (sosLifeThreat ? Math.min(count, 2) : 0),
      needs: parsedNeeds.length > 0 ? parsedNeeds : ["evacuation"],
      waterDepthCm: sosLifeThreat ? 140 : 85,
      immediateLifeThreat: sosLifeThreat,
      initialStatus: sosLifeThreat ? "verified" : "unverified",
    });

    setFeedback(`Added report to ${shortZoneLabel(sosZoneId)}. Zone scores updated.`);
    setSosMessage("");
    setSosPeople(6);
    setSosLifeThreat(false);
    setTriagePreview(null);
    window.setTimeout(() => setFeedback(null), 5000);
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-4 px-3.5 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">SOS reports</h1>
          <p className="text-xs text-muted">
            Add new SOS reports, verify pending entries, or mark duplicates across all 8
            Indore zones.
          </p>
        </div>
        <span className="font-display text-sm font-semibold tabular-nums text-muted">
          {filtered.length} shown / {state.reports.length} total
        </span>
      </div>

      {/* Add SOS report form */}
      <section className="rounded-sm border border-rule bg-panel p-3.5">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2.5 xl:flex-row xl:items-center"
        >
          <select
            aria-label="Zone for SOS report"
            value={sosZoneId}
            onChange={(e) => setSosZoneId(e.target.value)}
            className="rounded-sm border border-rule bg-panel px-2.5 py-2 text-xs text-ink xl:w-56"
          >
            {state.zones.map((z) => (
              <option key={z.id} value={z.id}>
                {shortZoneLabel(z.id)} — {z.name}
              </option>
            ))}
          </select>

          <input
            required
            value={sosMessage}
            onChange={(e) => setSosMessage(e.target.value)}
            placeholder="SOS message in Hindi, English or Hinglish"
            className="flex-1 rounded-sm border border-rule bg-panel px-3 py-2 text-xs text-ink placeholder:text-muted"
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-muted">
              People
              <input
                type="number"
                min={1}
                max={500}
                value={sosPeople}
                onChange={(e) => setSosPeople(Number(e.target.value))}
                className="w-16 rounded-sm border border-rule bg-panel px-2 py-2 text-xs tabular-nums text-ink"
              />
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-rule bg-canvas px-2.5 py-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={sosLifeThreat}
                onChange={(e) => setSosLifeThreat(e.target.checked)}
                className="h-3.5 w-3.5 accent-critical"
              />
              Verified life threat
            </label>

            <button
              type="button"
              disabled={analyzing || !sosMessage.trim()}
              onClick={handleAnalyze}
              className="inline-flex items-center gap-1.5 rounded-sm border border-water bg-panel px-3 py-2 text-xs font-medium text-water hover:bg-water-wash disabled:opacity-45"
            >
              {analyzing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Read message
            </button>

            <button
              type="submit"
              className="rounded-sm border border-ink bg-ink px-3.5 py-2 text-xs font-medium text-panel hover:bg-accent-solid-hover"
            >
              Add report to {shortZoneLabel(sosZoneId)}
            </button>
          </div>
        </form>

        {triagePreview && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rule bg-canvas px-3 py-2 text-xs text-ink">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span className="font-semibold">
                {triagePreview.mode === "gemini" ? "Gemini parser" : "Local rules"} (
                {triagePreview.language})
              </span>
              <span>
                People: <strong>{triagePreview.people}</strong>
              </span>
              <span>
                Vulnerable: <strong>{triagePreview.vulnerablePeople}</strong>
              </span>
              <span>
                Urgency:{" "}
                <strong className="capitalize">{triagePreview.urgency}</strong>
              </span>
              <span>
                Needs:{" "}
                <strong>
                  {triagePreview.needs
                    .map((n) => NEED_LABELS[n as keyof typeof NEED_LABELS] ?? n)
                    .join(", ")}
                </strong>
              </span>
              {triagePreview.possibleDuplicate.isDuplicate && (
                <span className="rounded-sm border border-warning bg-high-subtle px-1.5 py-0.5 font-semibold text-warning-ink">
                  Possible duplicate of {triagePreview.possibleDuplicate.matchedReportId}
                </span>
              )}
            </div>
            <span className="text-[11px] text-muted">{triagePreview.note}</span>
          </div>
        )}
        {feedback && <p className="mt-2 text-xs font-medium text-water">{feedback}</p>}
      </section>

      {/* Search & filters */}
      <section className="flex flex-col gap-2.5 rounded-sm border border-rule bg-panel p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          {(["all", "unverified", "verified", "duplicate", "merged"] as const).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-sm border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  statusFilter === key
                    ? "border-ink bg-ink text-panel"
                    : "border-rule bg-panel text-ink hover:bg-canvas"
                }`}
              >
                {key} <span className="ml-1 tabular-nums opacity-75">{counts[key]}</span>
              </button>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search report, landmark or name"
              className="w-full rounded-sm border border-rule bg-panel py-1.5 pl-8 pr-3 text-xs text-ink sm:w-60"
            />
          </div>
          <select
            aria-label="Filter by zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="all">All 8 zones</option>
            {state.zones.map((z) => (
              <option key={z.id} value={z.id}>
                {shortZoneLabel(z.id)} — {z.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Report rows */}
      <section className="divide-y divide-rule rounded-sm border border-rule bg-panel">
        {filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">
            No reports match your current search and filters.
          </p>
        ) : (
          filtered.map((report) => {
            const mergeCandidates = state.reports.filter(
              (other) =>
                other.zoneId === report.zoneId &&
                other.id !== report.id &&
                other.status !== "merged" &&
                other.status !== "duplicate"
            );
            const selectedTarget =
              dupTargetById[report.id] ?? report.duplicateOfId ?? mergeCandidates[0]?.id ?? "";

            return (
              <div
                key={report.id}
                className="flex flex-col gap-3 px-4 py-3 text-xs lg:flex-row lg:items-start lg:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 tabular-nums">
                    <span className="font-display text-sm font-bold text-ink">
                      {report.id}
                    </span>
                    <Link
                      href={`/zones/${report.zoneId}`}
                      className="rounded-sm border border-rule bg-canvas px-1.5 py-[1px] text-[11px] font-medium text-water hover:underline"
                    >
                      {shortZoneLabel(report.zoneId)} · {zoneMap.get(report.zoneId)}
                    </Link>
                    <span
                      className={`rounded-sm border px-1.5 py-[1px] text-[11px] font-semibold ${
                        STATUS_STYLE[report.status]
                      }`}
                    >
                      {STATUS_LABEL[report.status]}
                    </span>
                    <span className="text-[11px] capitalize text-muted">
                      {report.source} · {formatRelativeTime(report.createdAt)}
                    </span>
                    {report.immediateLifeThreat && (
                      <span className="rounded-sm border border-critical bg-critical-subtle px-1.5 py-[1px] text-[11px] font-semibold text-critical">
                        Life threat
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-ink">{report.title}</p>
                  <p className="max-w-3xl text-muted">{report.description}</p>
                  <p className="tabular-nums text-muted">
                    <strong className="text-ink">{report.peopleAffected}</strong> people (
                    {report.vulnerableCount} vulnerable) ·{" "}
                    {(report.waterDepthCm / 100).toFixed(1)} m water · {report.landmark} ·
                    Needs: {report.needs.map((n) => NEED_LABELS[n]).join(", ")}
                  </p>
                  {report.notes && (
                    <p className="text-[11px] text-muted">Note: {report.notes}</p>
                  )}
                </div>

                {/* Actions: one main action visible, secondary controls behind click */}
                <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {report.status !== "verified" && report.status !== "merged" && (
                      <button
                        type="button"
                        onClick={() =>
                          actions.setReportStatus(
                            report.id,
                            "verified",
                            "Verified from Reports page."
                          )
                        }
                        className="rounded-sm border border-water bg-water px-3 py-1.5 text-xs font-medium text-panel hover:bg-accent-solid-hover"
                      >
                        Verify report
                      </button>
                    )}
                    {report.status === "verified" && (
                      <button
                        type="button"
                        onClick={() =>
                          actions.setReportStatus(
                            report.id,
                            "unverified",
                            "Marked unverified for re-check."
                          )
                        }
                        className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
                      >
                        Mark unverified
                      </button>
                    )}

                    {report.status !== "merged" && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRowId((prev) =>
                            prev === report.id ? null : report.id
                          )
                        }
                        className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-canvas hover:text-ink"
                      >
                        {expandedRowId === report.id ? "Hide actions" : "More actions"}
                      </button>
                    )}
                  </div>

                  {expandedRowId === report.id && report.status !== "merged" && (
                    <div className="flex flex-wrap items-center gap-1.5 border border-rule bg-canvas p-2">
                      {report.status !== "duplicate" && (
                        <button
                          type="button"
                          onClick={() =>
                            actions.setReportStatus(
                              report.id,
                              "duplicate",
                              "Flagged as duplicate on Reports page."
                            )
                          }
                          className="rounded-sm border border-rule bg-panel px-2.5 py-1 text-xs font-medium text-ink hover:bg-low-solid"
                        >
                          Mark duplicate
                        </button>
                      )}

                      {mergeCandidates.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          <select
                            aria-label={`Target report to merge ${report.id} into`}
                            value={selectedTarget}
                            onChange={(e) =>
                              setDupTargetById((prev) => ({
                                ...prev,
                                [report.id]: e.target.value,
                              }))
                            }
                            className="rounded-sm border border-rule bg-panel px-1.5 py-1 text-xs text-ink"
                          >
                            {mergeCandidates.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.id}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => actions.mergeDuplicate(report.id, selectedTarget)}
                            className="rounded-sm border border-ink bg-panel px-2 py-1 text-xs font-medium text-ink hover:bg-low-solid"
                          >
                            Merge into {selectedTarget}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
