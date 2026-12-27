"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Loader2, PhoneCall } from "lucide-react";
import {
  DISASTER_CONFIGS,
  DISASTER_TYPES,
} from "@/lib/disasters";
import { useRescueStore } from "@/lib/store";
import { shortZoneLabel } from "@/lib/ui";
import type { DisasterType, ReportNeed } from "@/types/rescue";

export function HelpPage() {
  const { state, actions } = useRescueStore();

  const [disasterType, setDisasterType] = useState<DisasterType>("flood");
  const [disasterDetails, setDisasterDetails] = useState<Record<string, string>>({});
  const [zoneId, setZoneId] = useState(state.zones[0]?.id ?? "Z-01");
  const [message, setMessage] = useState("");
  const [people, setPeople] = useState(4);
  const [immediateDanger, setImmediateDanger] = useState(false);
  const [reading, setReading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [readNote, setReadNote] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const disasterConfig = DISASTER_CONFIGS[disasterType];

  const handleReadMessage = async () => {
    if (!message.trim()) return;
    setReading(true);
    setReadNote(null);
    const zone = state.zones.find((z) => z.id === zoneId);
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message.trim(),
          zoneName: zone?.name,
        }),
      });
      if (!res.ok) throw new Error("failed");
      const data = await res.json();
      if (data.people) setPeople(data.people);
      if (data.urgency === "critical") setImmediateDanger(true);
      setReadNote(
        `Detected ${data.people ?? people} people, urgency: ${data.urgency ?? "high"}. Check before sending.`
      );
    } catch {
      setReadNote("Could not read automatically. Just fill the fields and send.");
    } finally {
      setReading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = message.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    const count = Math.max(1, Number(people) || 1);
    const needs: ReportNeed[] = Array.from(
      new Set([
        ...disasterConfig.defaultNeeds,
        ...(immediateDanger ? (["evacuation", "medical"] as ReportNeed[]) : []),
      ])
    );
    const title = `${disasterConfig.label}: ${
      clean.length > 56 ? `${clean.slice(0, 53)}...` : clean
    }`;

    let reportId = `R-${101 + state.reports.length}`;
    let notice = "Saved on this device only";

    try {
      const res = await fetch("/api/public/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          zoneId,
          disasterType,
          disasterDetails,
          title,
          description: clean,
          landmark: "Submitted from I need help",
          peopleAffected: count,
          vulnerableCount: immediateDanger ? Math.min(count, 2) : 0,
          needs,
          immediateLifeThreat: immediateDanger,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.id) reportId = String(data.id);
        notice =
          data?.savedTo === "supabase"
            ? "Saved to shared database. This tracking ID works from any device."
            : "Saved on this device only";
      }
    } catch {
      notice = "Saved on this device only";
    }

    actions.addReport({
      id: reportId,
      zoneId,
      disasterType,
      disasterDetails,
      title,
      description: clean,
      reporterName: "Citizen Request (Demo)",
      reporterPhone: "Demo Local",
      source: "app",
      landmark: "Submitted from I need help",
      peopleAffected: count,
      vulnerableCount: immediateDanger ? Math.min(count, 2) : 0,
      needs,
      waterDepthCm:
        disasterType === "flood" ? (immediateDanger ? 140 : 85) : 0,
      immediateLifeThreat: immediateDanger,
      initialStatus: immediateDanger ? "verified" : "unverified",
    });

    setSaveNotice(notice);
    setSubmittedId(reportId);
    setSubmitting(false);
  };

  return (
    <div className="mx-auto max-w-[600px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Emergency call bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-critical bg-critical-subtle px-4 py-3">
        <div>
          <p className="font-display text-xl font-bold leading-tight text-critical">
            Life in danger? Call 112
          </p>
          <p className="text-sm text-ink">Demo form does not reach real teams.</p>
        </div>
        <a
          href="tel:112"
          className="inline-flex items-center gap-2 rounded-sm border border-critical bg-critical px-4 py-2.5 text-sm font-semibold text-panel"
        >
          <PhoneCall className="h-4 w-4" />
          Call 112
        </a>
      </div>

      {submittedId ? (
        <section className="space-y-5 rounded-sm border border-rule bg-panel p-6">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold text-ink">
              Request received
            </h1>
            <p className="text-base text-muted">
              Save this number to check your status.
            </p>
          </div>
          <div className="border border-rule bg-canvas px-4 py-4">
            <p className="text-sm text-muted">Report ID</p>
            <p className="font-display text-4xl font-bold tabular-nums text-ink">
              {submittedId}
            </p>
          </div>
          {saveNotice && (
            <p className="border-l-[3px] border-marigold bg-high-subtle px-3 py-2 text-xs font-medium text-ink">
              {saveNotice}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/track?id=${encodeURIComponent(submittedId)}`}
              className="rounded-sm border border-water bg-water px-5 py-3 text-base font-semibold text-panel"
            >
              Track my report
            </Link>
            <Link
              href="/"
              className="rounded-sm border border-rule bg-panel px-5 py-3 text-base font-medium text-ink hover:bg-canvas"
            >
              Back home
            </Link>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-sm border border-rule bg-panel p-5 sm:p-6"
        >
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold text-ink">I need help</h1>
            <p className="text-base text-muted">
              Tell us where you are and how many people need help.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="help-disaster" className="block text-sm font-medium text-ink">
              What kind of emergency?
            </label>
            <select
              id="help-disaster"
              value={disasterType}
              onChange={(e) => {
                setDisasterType(e.target.value as DisasterType);
                setDisasterDetails({});
              }}
              className="w-full rounded-sm border border-rule bg-panel px-3 py-3 text-base text-ink"
            >
              {DISASTER_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {DISASTER_CONFIGS[dt].label} ({DISASTER_CONFIGS[dt].hindi})
                </option>
              ))}
            </select>
            <p className="text-xs text-muted">
              {disasterConfig.summary} Typical help: {disasterConfig.resourceGuidance}.
            </p>
          </div>

          <div className="space-y-3 rounded-sm border border-rule bg-canvas p-3.5">
            {disasterConfig.questions.map((q) => (
              <div key={q.key} className="space-y-1">
                <label
                  htmlFor={`q-${q.key}`}
                  className="block text-sm font-medium text-ink"
                >
                  {q.label}
                </label>
                {q.type === "select" && q.options ? (
                  <select
                    id={`q-${q.key}`}
                    value={disasterDetails[q.key] ?? ""}
                    onChange={(e) =>
                      setDisasterDetails((prev) => ({
                        ...prev,
                        [q.key]: e.target.value,
                      }))
                    }
                    className="w-full rounded-sm border border-rule bg-panel px-3 py-2.5 text-sm text-ink"
                  >
                    <option value="">{q.placeholder || "Choose option"}</option>
                    {q.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex gap-2">
                    {["Yes", "No", "Not sure"].map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        onClick={() =>
                          setDisasterDetails((prev) => ({
                            ...prev,
                            [q.key]: choice,
                          }))
                        }
                        className={`rounded-sm border px-3 py-1.5 text-sm font-medium ${
                          disasterDetails[q.key] === choice
                            ? "border-water bg-water text-panel"
                            : "border-rule bg-panel text-ink hover:bg-water-wash"
                        }`}
                      >
                        {choice}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="help-zone" className="block text-sm font-medium text-ink">
              Where are you?
            </label>
            <select
              id="help-zone"
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              className="w-full rounded-sm border border-rule bg-panel px-3 py-3 text-base text-ink"
            >
              {state.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {shortZoneLabel(z.id)} — {z.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="help-message" className="block text-sm font-medium text-ink">
              What happened? (Hindi, English or Hinglish)
            </label>
            <textarea
              id="help-message"
              required
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Example: 4 people stuck on first floor, water rising"
              className="w-full rounded-sm border border-rule bg-panel px-3 py-3 text-base text-ink placeholder:text-muted"
            />
            <button
              type="button"
              disabled={reading || !message.trim()}
              onClick={handleReadMessage}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-water hover:underline disabled:opacity-45"
            >
              {reading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Read message to fill people count
            </button>
            {readNote && <p className="text-sm text-muted">{readNote}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="help-people" className="block text-sm font-medium text-ink">
              How many people need help?
            </label>
            <input
              id="help-people"
              type="number"
              min={1}
              max={500}
              value={people}
              onChange={(e) => setPeople(Number(e.target.value))}
              className="w-32 rounded-sm border border-rule bg-panel px-3 py-3 text-base tabular-nums text-ink"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-sm border border-rule bg-canvas px-4 py-3 text-base text-ink">
            <input
              type="checkbox"
              checked={immediateDanger}
              onChange={(e) => setImmediateDanger(e.target.checked)}
              className="h-4 w-4 accent-critical"
            />
            Someone is in immediate danger
          </label>

          {/* One main action */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-sm border border-critical bg-critical px-5 py-4 text-base font-bold text-panel transition-colors hover:bg-critical-solid-hover disabled:opacity-60"
          >
            {submitting ? "Sending..." : "Send help request"}
          </button>
        </form>
      )}
    </div>
  );
}
