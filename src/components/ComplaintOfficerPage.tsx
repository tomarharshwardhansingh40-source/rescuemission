"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { PhoneCall } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { useDutyClock } from "@/components/AppShell";
import { shortZoneLabel } from "@/lib/ui";
import {
  COMPLAINT_STATUS_LABELS,
  getCategoryLabel,
} from "@/lib/complaint-i18n";
import { formatTimeIST } from "@/lib/format";

export function ComplaintOfficerPage() {
  const { state, actions } = useRescueStore();
  const { nowMs, sessionStartMs } = useDutyClock();

  const [filter, setFilter] = useState<"all" | "escalated" | "open" | "closed">("all");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [closeDrafts, setCloseDrafts] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return state.complaints.filter((c) => {
      if (filter === "escalated") return c.escalatedToSenior && c.status !== "closed";
      if (filter === "open") return c.status !== "closed";
      if (filter === "closed") return c.status === "closed";
      return true;
    });
  }, [state.complaints, filter]);

  const escalatedCount = state.complaints.filter(
    (c) => c.escalatedToSenior && c.status !== "closed"
  ).length;

  return (
    <div className="mx-auto max-w-[1160px] space-y-4 px-3.5 py-4 sm:px-5">
      {/* Persistent Call 112 Safety Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-critical bg-critical-subtle px-3.5 py-2 text-xs text-ink">
        <span className="font-semibold text-critical">
          Life-threatening situations: instruct citizen to call 112 immediately.
        </span>
        <a
          href="tel:112"
          className="inline-flex items-center gap-1 rounded-sm border border-critical bg-critical px-2.5 py-1 text-xs font-semibold text-panel"
        >
          <PhoneCall className="h-3.5 w-3.5" />
          Call 112
        </a>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            Complaint officer view
          </h1>
          <p className="text-xs text-muted">
            Demo only — does not reach any real authority. Officers can reply and close
            with a written reason, but cannot delete complaints. Unreplied complaints
            escalate to the senior officer view after 30 seconds (demo timing).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href="/complaints"
            className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-water hover:bg-water-wash"
          >
            File a complaint
          </Link>
          <Link
            href="/track"
            className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
          >
            Public tracker
          </Link>
        </div>
      </div>

      {/* Filters */}
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rule bg-panel p-3 text-xs">
        <div className="flex flex-wrap gap-1">
          {(["all", "escalated", "open", "closed"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`rounded-sm border px-2.5 py-1 font-medium capitalize ${
                filter === k
                  ? "border-ink bg-ink text-panel"
                  : "border-rule bg-panel text-ink hover:bg-canvas"
              }`}
            >
              {k === "escalated" ? `Senior escalated (${escalatedCount})` : k}
            </button>
          ))}
        </div>
        <span className="text-muted">
          No delete allowed · Closing requires a written reason
        </span>
      </section>

      {/* Complaint review cards (no delete action anywhere) */}
      <section className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-sm border border-rule bg-panel p-6 text-center text-sm text-muted">
            No complaints match this filter.
          </div>
        ) : (
          filtered.map((complaint) => {
            const createdMs = new Date(complaint.createdAt).getTime();
            const isSessionComplaint = createdMs >= sessionStartMs - 2000;
            const elapsedSec = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
            const remainingSec = Math.max(0, 30 - elapsedSec);
            const awaitingReply =
              complaint.status === "received" || complaint.status === "under_review";
            const replyText = replyDrafts[complaint.id] ?? "";
            const closeText = closeDrafts[complaint.id] ?? "";

            return (
              <article
                key={complaint.id}
                className={`space-y-3 rounded-sm border bg-panel p-4 text-xs ${
                  complaint.escalatedToSenior && complaint.status !== "closed"
                    ? "border-critical border-l-[3px]"
                    : "border-rule"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rule pb-2.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="font-display text-base font-bold text-ink">
                        {complaint.id}
                      </span>
                      <span className="rounded-sm border border-rule bg-canvas px-1.5 py-[1px] font-medium text-ink">
                        {shortZoneLabel(complaint.zoneId)}
                      </span>
                      <span
                        className={`rounded-sm border px-1.5 py-[1px] font-semibold ${
                          complaint.status === "closed"
                            ? "border-rule bg-canvas text-muted"
                            : complaint.status === "replied"
                            ? "border-water bg-water-wash text-water"
                            : "border-warning bg-high-subtle text-warning-ink"
                        }`}
                      >
                        {COMPLAINT_STATUS_LABELS[complaint.status].en}
                      </span>
                      {complaint.escalatedToSenior && complaint.status !== "closed" && (
                        <span className="rounded-sm border border-critical bg-critical-subtle px-1.5 py-[1px] font-semibold text-critical">
                          Senior officer view
                        </span>
                      )}
                      {complaint.lifeThreatening && (
                        <span className="rounded-sm border border-critical bg-critical px-1.5 py-[1px] font-semibold text-panel">
                          Life threat — Call 112
                        </span>
                      )}
                      {awaitingReply &&
                        !complaint.escalatedToSenior &&
                        isSessionComplaint &&
                        remainingSec > 0 && (
                          <span className="font-semibold text-warning-ink">
                            Escalates in {remainingSec}s
                          </span>
                        )}
                    </div>
                    <h2 className="font-display text-lg font-bold text-ink">
                      {getCategoryLabel(complaint.category, "en")} —{" "}
                      {complaint.department}
                    </h2>
                    <p className="text-muted">
                      {complaint.locationText} · Filed{" "}
                      <span className="tabular-nums">
                        {formatTimeIST(complaint.createdAt)} IST
                      </span>{" "}
                      ·{" "}
                      {complaint.isAnonymous
                        ? "Anonymous"
                        : "Identity protected on public tracker"}
                    </p>
                  </div>

                  <Link
                    href={`/track?id=${encodeURIComponent(complaint.id)}`}
                    className="rounded-sm border border-rule bg-canvas px-2.5 py-1 font-medium text-water hover:underline"
                  >
                    Public tracker view
                  </Link>
                </div>

                <p className="text-sm text-ink">{complaint.description}</p>

                {complaint.photoDataUrl && (
                  <div className="space-y-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={complaint.photoDataUrl}
                      alt={complaint.photoName ?? "Attached complaint photo"}
                      className="max-h-40 rounded-sm border border-rule object-cover"
                    />
                  </div>
                )}

                {complaint.replies.length > 0 && (
                  <div className="divide-y divide-rule border border-rule bg-canvas">
                    {complaint.replies.map((rep) => (
                      <div key={rep.id} className="px-3 py-2">
                        <p className="text-[11px] tabular-nums text-muted">
                          <strong className="text-ink">{rep.author}</strong> ·{" "}
                          {formatTimeIST(rep.createdAt)} IST
                        </p>
                        <p className="mt-0.5 text-ink">{rep.message}</p>
                      </div>
                    ))}
                  </div>
                )}

                {complaint.status === "closed" ? (
                  <div className="border-l-2 border-ink bg-canvas px-3 py-2">
                    <p className="font-semibold text-ink">Closed</p>
                    <p className="text-muted">Reason: {complaint.closeReason}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 border-t border-rule pt-3 md:grid-cols-2">
                    {/* Reply box */}
                    <div className="space-y-1.5">
                      <label className="block font-semibold text-ink">
                        Officer reply
                      </label>
                      <textarea
                        rows={2}
                        value={replyText}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [complaint.id]: e.target.value,
                          }))
                        }
                        placeholder="Write reply (stops 30s escalation)"
                        className="w-full rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs text-ink"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={!replyText.trim()}
                          onClick={() => {
                            actions.replyToComplaint(
                              complaint.id,
                              replyText,
                              complaint.escalatedToSenior
                                ? "Senior Officer (Demo)"
                                : "Duty Officer (Demo)"
                            );
                            setReplyDrafts((prev) => ({ ...prev, [complaint.id]: "" }));
                          }}
                          className="rounded-sm border border-water bg-water px-3 py-1.5 font-medium text-panel disabled:opacity-45"
                        >
                          Send reply
                        </button>
                        {complaint.status === "received" && (
                          <button
                            type="button"
                            onClick={() => actions.markComplaintReview(complaint.id)}
                            className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 font-medium text-ink hover:bg-canvas"
                          >
                            Mark under review
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Close box (written reason required) */}
                    <div className="space-y-1.5">
                      <label className="block font-semibold text-ink">
                        Close complaint (written reason required)
                      </label>
                      <textarea
                        rows={2}
                        value={closeText}
                        onChange={(e) =>
                          setCloseDrafts((prev) => ({
                            ...prev,
                            [complaint.id]: e.target.value,
                          }))
                        }
                        placeholder="Explain how this complaint was resolved or why it is closing"
                        className="w-full rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs text-ink"
                      />
                      <button
                        type="button"
                        disabled={!closeText.trim()}
                        onClick={() => {
                          actions.closeComplaint(complaint.id, closeText);
                          setCloseDrafts((prev) => ({ ...prev, [complaint.id]: "" }));
                        }}
                        className="rounded-sm border border-ink bg-ink px-3 py-1.5 font-medium text-panel disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Close complaint
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
