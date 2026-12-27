"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MessageSquare, PhoneCall, X } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import type { HelpDeskMode, PendingAction } from "@/lib/helpdesk-tools";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  showCall112?: boolean;
  modeTag?: string;
  pendingActions?: PendingAction[];
  actionResolved?: boolean;
}

const OFFICER_SUGGESTIONS = [
  "Which area needs help first and why?",
  "List silent zones",
  "Find the nearest free boat for Zone 1",
  "Draft an alert for Zone 2",
];

const PUBLIC_SUGGESTIONS = [
  "Family trapped on roof in Rajwada",
  "मुझे मदद चाहिए, पानी भर रहा है",
  "Khajrana me building me aag lag gayi hai",
  "How do I track my report?",
];

export function HelpDeskPanel({ mode }: { mode: HelpDeskMode }) {
  const { state, actions } = useRescueStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
    };
    const nextHistory = [...messages, userMsg].slice(-10).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/helpdesk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          message: text,
          history: nextHistory.slice(0, -1),
          // Public mode never sends app data to the server
          snapshot:
            mode === "officer"
              ? {
                  zones: state.zones,
                  reports: state.reports,
                  resources: state.resources,
                }
              : undefined,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text:
            data.reply ||
            "Help desk could not answer right now. Please try again or use the form.",
          showCall112: Boolean(data.showCall112),
          modeTag:
            data.mode === "fallback"
              ? "Offline fallback"
              : data.mode === "rate_limited"
              ? "Rate limit"
              : data.mode === "server_guard"
              ? "Privacy protection"
              : undefined,
          pendingActions: Array.isArray(data.pendingActions)
            ? data.pendingActions
            : [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text: "Help desk is currently unavailable. Please use the main pages directly.",
          modeTag: "Unavailable",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = (msgId: string, action: PendingAction) => {
    let confirmNote = "Confirmed.";
    if (action.kind === "dispatch_unit" && action.resourceId) {
      actions.approveZoneDispatch(
        action.zoneId,
        [action.resourceId],
        `Confirmed via Help desk: ${action.label}`
      );
      confirmNote = `Confirmed: ${action.resourceName ?? action.resourceId} marked busy and simulated alert sent for ${action.zoneId}.`;
    } else if (action.kind === "draft_alert") {
      actions.sendAlert({
        zoneId: action.zoneId,
        title: action.alertTitle ?? `Simulated alert for ${action.zoneId}`,
        message: action.alertMessage ?? action.summary,
        severity: action.severity ?? "high",
        channels: ["app", "sms"],
        recipientGroup: "Indore District EOC (Simulated)",
      });
      confirmNote = `Confirmed: simulated alert sent for ${action.zoneId}.`;
    } else if (action.kind === "submit_public_report" && action.publicReport) {
      const repId = `R-${101 + state.reports.length}`;
      actions.addReport({
        zoneId: action.publicReport.zoneId,
        disasterType: action.publicReport.disasterType ?? "flood",
        title:
          action.publicReport.message.length > 68
            ? `${action.publicReport.message.slice(0, 65)}...`
            : action.publicReport.message,
        description: action.publicReport.message,
        reporterName: "Citizen (Help desk)",
        reporterPhone: "Demo Local",
        source: "app",
        landmark: "Submitted via Help desk",
        peopleAffected: action.publicReport.peopleAffected,
        vulnerableCount: action.publicReport.lifeThreat ? 1 : 0,
        needs: action.publicReport.needs,
        waterDepthCm:
          (action.publicReport.disasterType ?? "flood") === "flood"
            ? action.publicReport.lifeThreat
              ? 140
              : 85
            : 0,
        immediateLifeThreat: action.publicReport.lifeThreat,
        initialStatus: action.publicReport.lifeThreat ? "verified" : "unverified",
      });
      confirmNote = `Report submitted. Your tracking ID is ${repId}. Open Track my report to check status.`;
    }

    setMessages((prev) =>
      prev
        .map((m) => (m.id === msgId ? { ...m, actionResolved: true } : m))
        .concat({
          id: `c-${Date.now()}`,
          role: "assistant",
          text: confirmNote,
        })
    );
  };

  const handleCancelAction = (msgId: string) => {
    setMessages((prev) =>
      prev
        .map((m) => (m.id === msgId ? { ...m, actionResolved: true } : m))
        .concat({
          id: `x-${Date.now()}`,
          role: "assistant",
          text: "Cancelled. No changes were made.",
        })
    );
  };

  const suggestions = mode === "officer" ? OFFICER_SUGGESTIONS : PUBLIC_SUGGESTIONS;

  return (
    <>
      {/* Plain Help desk trigger button (no robot or sparkle icons) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Open Help desk"
        className={`fixed right-3 z-40 inline-flex h-11 w-11 items-center justify-center gap-2 rounded-sm border border-water-deep bg-water text-xs font-semibold text-panel hover:bg-water-deep sm:right-4 sm:h-auto sm:w-auto sm:px-3.5 sm:py-2 ${
          mode === "officer" ? "bottom-16 md:bottom-4" : "bottom-4"
        }`}
      >
        <MessageSquare className="h-4 w-4 shrink-0 text-text-on-accent" />
        <span className="hidden sm:inline">Help desk</span>
      </button>

      {/* Plain side panel */}
      {open && (
        <aside
          role="dialog"
          aria-label="Help desk"
          className="fixed bottom-0 right-0 z-50 flex h-[86vh] w-full flex-col border-l border-t border-ink bg-panel sm:h-[580px] sm:max-w-[390px] sm:border-l sm:border-t"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-rule bg-panel px-3.5 py-2.5">
            <div>
              <h2 className="font-display text-lg font-bold leading-none text-ink">
                Help desk
              </h2>
              <p className="mt-0.5 text-[11px] text-muted">
                {mode === "officer"
                  ? "Officer assistant · confirm before dispatch"
                  : "Public intake · Hindi, English or Hinglish"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="rounded-sm border border-rule px-2 py-1 text-[11px] text-muted hover:bg-canvas hover:text-ink"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Help desk"
                className="rounded-sm border border-rule p-1 text-ink hover:bg-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-canvas p-3">
            {messages.length === 0 && (
              <div className="space-y-2">
                <p className="text-xs text-muted">Suggested questions:</p>
                <div className="flex flex-col gap-1.5">
                  {suggestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="rounded-sm border border-rule bg-panel px-3 py-2 text-left text-xs text-ink hover:border-water"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                {mode === "public" && (
                  <p className="text-[11px] text-muted">
                    Demo only. Other people&apos;s data is never shown.
                  </p>
                )}
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className="space-y-2">
                {m.showCall112 && (
                  <div className="flex items-center justify-between gap-2 rounded-sm border border-critical bg-critical-subtle px-3 py-2 text-xs">
                    <span className="font-semibold text-critical">
                      Life at risk? Call 112 first.
                    </span>
                    <a
                      href="tel:112"
                      className="inline-flex items-center gap-1 rounded-sm border border-critical bg-critical px-2 py-1 font-semibold text-panel"
                    >
                      <PhoneCall className="h-3 w-3" />
                      Call 112
                    </a>
                  </div>
                )}

                <div
                  className={`rounded-sm border px-3 py-2 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "ml-6 border-water bg-water-wash text-ink"
                      : "mr-4 border-rule bg-panel text-ink"
                  }`}
                >
                  {m.modeTag && (
                    <p className="mb-1 text-[10px] font-semibold text-warning-ink">
                      {m.modeTag}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  {m.text.includes("Track my report") && (
                    <Link
                      href="/track"
                      className="mt-1.5 inline-block font-medium text-water underline"
                    >
                      Open Track my report
                    </Link>
                  )}
                </div>

                {!m.actionResolved &&
                  m.pendingActions &&
                  m.pendingActions.length > 0 &&
                  m.pendingActions.map((pa) => (
                    <div
                      key={pa.id}
                      className="mr-4 space-y-2 rounded-sm border border-ink bg-panel p-2.5 text-xs"
                    >
                      <p className="font-semibold text-ink">{pa.label}</p>
                      <p className="text-muted">{pa.summary}</p>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirm(m.id, pa)}
                          className="rounded-sm border border-ink bg-ink px-3 py-1.5 font-semibold text-panel hover:bg-accent-solid-hover"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelAction(m.id)}
                          className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 font-medium text-ink hover:bg-canvas"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            ))}

            {loading && (
              <p className="text-xs text-muted">Checking live data...</p>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-1.5 border-t border-rule bg-panel p-2.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === "officer"
                  ? "Ask about zones, units or alerts"
                  : "Type in Hindi, English or Hinglish"
              }
              className="min-w-0 flex-1 rounded-sm border border-rule bg-panel px-2.5 py-2 text-xs text-ink placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="shrink-0 rounded-sm border border-water bg-water px-3 py-2 text-xs font-medium text-panel disabled:opacity-45"
            >
              Send
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
