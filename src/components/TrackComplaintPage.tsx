"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PhoneCall, Search } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { shortZoneLabel } from "@/lib/ui";
import {
  COMPLAINT_STATUS_LABELS,
  COMPLAINT_STATUS_ORDER,
  getCategoryLabel,
  type ComplaintLang,
} from "@/lib/complaint-i18n";
import { formatTimeIST } from "@/lib/format";

const COPY = {
  en: {
    emergencyTitle: "Life-threatening situation? Call 112",
    call112: "Call 112",
    demoBanner:
      "Demo tracker only: no real authority is connected. Complainant name and phone are never shown publicly.",
    heading: "Track my report",
    subheading: "Enter a report ID (R-...) or complaint ID (CMP-...) to check status.",
    fileLink: "File a complaint",
    officerLink: "Officer view",
    placeholder: "Report or complaint ID (e.g. R-101 or CMP-2026-001)",
    search: "Check status",
    demoIds: "Demo IDs:",
    notFound: "No report or complaint found with that ID.",
    escalatedTitle: "Escalated to senior officer",
    escalatedSub: "No reply arrived within 30 seconds (demo timing).",
    identityNote: "Privacy: complainant details are hidden on public tracking.",
    dept: "Department",
    location: "Location",
    filed: "Filed",
    replies: "Officer replies",
    noReplies: "No reply yet.",
    closedReason: "Closure reason",
  },
  hi: {
    emergencyTitle: "जान को खतरा है? 112 पर कॉल करें",
    call112: "112 पर कॉल करें",
    demoBanner:
      "केवल डेमो ट्रैकर: कोई वास्तविक प्राधिकरण जुड़ा नहीं है। शिकायतकर्ता का नाम और फोन कभी सार्वजनिक रूप से नहीं दिखाया जाता।",
    heading: "शिकायत ट्रैक करें",
    subheading: "स्थिति देखने के लिए अपनी शिकायत संख्या दर्ज करें।",
    fileLink: "शिकायत दर्ज करें",
    officerLink: "अधिकारी दृश्य",
    placeholder: "शिकायत संख्या (उदा. CMP-2026-001)",
    search: "स्थिति देखें",
    demoIds: "डेमो संख्याएँ:",
    notFound: "इस संख्या से कोई शिकायत नहीं मिली।",
    escalatedTitle: "वरिष्ठ अधिकारी को भेजा गया",
    escalatedSub: "30 सेकंड में कोई जवाब नहीं मिला (डेमो समय)।",
    identityNote: "गोपनीयता: शिकायतकर्ता की पहचान सार्वजनिक पेज पर छिपी रहती है।",
    dept: "विभाग",
    location: "स्थान",
    filed: "दर्ज समय",
    replies: "अधिकारी का जवाब",
    noReplies: "अभी तक कोई जवाब नहीं।",
    closedReason: "बंद करने का कारण",
  },
} as const;

export function TrackComplaintPage() {
  const { state } = useRescueStore();
  const searchParams = useSearchParams();
  const [lang, setLang] = useState<ComplaintLang>("en");
  const t = COPY[lang];

  const paramId = searchParams.get("id") ?? "";
  const [inputId, setInputId] = useState(paramId || "CMP-2026-001");
  const [queryId, setQueryId] = useState(paramId || "CMP-2026-001");
  const [remoteMode, setRemoteMode] = useState<"idle" | "supabase" | "local_demo">("idle");
  const [remoteRecord, setRemoteRecord] = useState<Record<string, unknown> | null>(null);
  const [remoteReplies, setRemoteReplies] = useState<
    Array<{ id: string; author: string; message: string; created_at: string }>
  >([]);

  useEffect(() => {
    if (paramId) {
      setInputId(paramId);
      setQueryId(paramId);
    }
  }, [paramId]);

  useEffect(() => {
    const clean = queryId.trim().toUpperCase();
    if (!clean) return;
    let active = true;
    fetch(`/api/public/track?id=${encodeURIComponent(clean)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data?.mode === "supabase" && data?.record) {
          setRemoteMode("supabase");
          setRemoteRecord(data.record);
          setRemoteReplies(Array.isArray(data.replies) ? data.replies : []);
        } else {
          setRemoteMode("local_demo");
          setRemoteRecord(null);
          setRemoteReplies([]);
        }
      })
      .catch(() => {
        if (!active) return;
        setRemoteMode("local_demo");
        setRemoteRecord(null);
        setRemoteReplies([]);
      });
    return () => {
      active = false;
    };
  }, [queryId]);

  const complaint = useMemo(() => {
    const clean = queryId.trim().toUpperCase();
    if (!clean) return null;
    if (remoteMode === "supabase" && remoteRecord && clean.startsWith("CMP-")) {
      return {
        id: String(remoteRecord.id),
        category: String(remoteRecord.category) as "other",
        zoneId: String(remoteRecord.zone_id),
        locationText: "Protected on public tracker",
        department: String(remoteRecord.department),
        description: "Loaded from shared Supabase status view (private text hidden).",
        lifeThreatening: Boolean(remoteRecord.life_threatening),
        isAnonymous: true,
        status: String(remoteRecord.status) as "received" | "under_review" | "replied" | "closed",
        escalatedToSenior: Boolean(remoteRecord.escalated_to_senior),
        closeReason: remoteRecord.close_reason ? String(remoteRecord.close_reason) : undefined,
        replies: remoteReplies.map((r) => ({
          id: String(r.id),
          author: String(r.author),
          message: String(r.message),
          createdAt: String(r.created_at),
        })),
        createdAt: String(remoteRecord.created_at),
        updatedAt: String(remoteRecord.updated_at),
      };
    }
    return state.complaints.find((c) => c.id.toUpperCase() === clean) ?? null;
  }, [state.complaints, queryId, remoteMode, remoteRecord, remoteReplies]);

  const trackedReport = useMemo(() => {
    const clean = queryId.trim().toUpperCase();
    if (!clean || complaint) return null;
    if (remoteMode === "supabase" && remoteRecord && clean.startsWith("R-")) {
      return {
        id: String(remoteRecord.id),
        zoneId: String(remoteRecord.zone_id),
        title: `${String(remoteRecord.disaster_type ?? "emergency").replace(/_/g, " ")} report`,
        description: "Status loaded from shared Supabase (private contact details hidden).",
        landmark: "Protected on public tracker",
        peopleAffected: Number(remoteRecord.people_affected ?? 1),
        status: String(remoteRecord.status ?? "unverified"),
        createdAt: String(remoteRecord.created_at),
      };
    }
    return state.reports.find((r) => r.id.toUpperCase() === clean) ?? null;
  }, [state.reports, queryId, complaint, remoteMode, remoteRecord]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setQueryId(inputId.trim());
  };

  const currentStageIndex = complaint
    ? COMPLAINT_STATUS_ORDER.indexOf(complaint.status)
    : -1;

  return (
    <div className="mx-auto max-w-[760px] space-y-4 px-3.5 py-4 sm:px-5">
      {/* Persistent Call 112 Safety Bar */}
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-critical bg-critical-subtle px-3.5 py-2.5 text-ink"
      >
        <p className="font-display text-lg font-bold leading-tight text-critical">
          {t.emergencyTitle}
        </p>
        <a
          href="tel:112"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-critical bg-critical px-3 py-1.5 text-xs font-semibold text-panel hover:bg-critical-solid-hover"
        >
          <PhoneCall className="h-3.5 w-3.5" />
          {t.call112}
        </a>
      </div>

      <div className="border-l-[3px] border-warning bg-high-subtle px-3 py-2 text-xs text-ink">
        {remoteMode === "supabase"
          ? "Connected to shared database. Tracking IDs work from any device; personal details stay hidden."
          : `${t.demoBanner} Saved on this device only.`}
      </div>

      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">{t.heading}</h1>
          <p className="text-xs text-muted">{t.subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex overflow-hidden rounded-sm border border-rule bg-panel">
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2.5 py-1.5 text-xs font-medium ${
                lang === "en" ? "bg-ink text-panel" : "text-ink hover:bg-canvas"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang("hi")}
              className={`px-2.5 py-1.5 text-xs font-medium ${
                lang === "hi" ? "bg-ink text-panel" : "text-ink hover:bg-canvas"
              }`}
            >
              हिंदी
            </button>
          </div>
          <Link
            href="/complaints"
            className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-water hover:bg-water-wash"
          >
            {t.fileLink}
          </Link>
          <Link
            href="/complaints/officer"
            className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
          >
            {t.officerLink}
          </Link>
        </div>
      </div>

      {/* Lookup box */}
      <section className="space-y-2.5 rounded-sm border border-rule bg-panel p-4">
        <form onSubmit={handleLookup} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={inputId}
              onChange={(e) => setInputId(e.target.value)}
              placeholder={t.placeholder}
              className="w-full rounded-sm border border-rule bg-panel py-2.5 pl-9 pr-3 text-sm tabular-nums text-ink"
            />
          </div>
          <button
            type="submit"
            className="rounded-sm border border-ink bg-ink px-4 py-2.5 text-xs font-semibold text-panel hover:bg-accent-solid-hover"
          >
            {t.search}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <span>{t.demoIds}</span>
          {state.reports.slice(0, 2).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setInputId(r.id);
                setQueryId(r.id);
              }}
              className="rounded-sm border border-rule bg-canvas px-2 py-0.5 tabular-nums text-ink hover:bg-low-solid"
            >
              {r.id}
            </button>
          ))}
          {state.complaints.slice(0, 3).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setInputId(c.id);
                setQueryId(c.id);
              }}
              className="rounded-sm border border-rule bg-canvas px-2 py-0.5 tabular-nums text-ink hover:bg-low-solid"
            >
              {c.id}
            </button>
          ))}
        </div>
      </section>

      {/* Public status card — strictly NO name or phone shown */}
      {!complaint && !trackedReport ? (
        <section className="rounded-sm border border-rule bg-panel p-6 text-center text-sm text-muted">
          {t.notFound}
        </section>
      ) : trackedReport ? (
        <section className="space-y-4 rounded-sm border border-rule bg-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rule pb-3">
            <div>
              <p className="font-display text-sm font-bold tabular-nums text-muted">
                {trackedReport.id} · {shortZoneLabel(trackedReport.zoneId)}
              </p>
              <h2 className="font-display text-2xl font-bold text-ink">
                {trackedReport.title}
              </h2>
            </div>
            <span className="rounded-sm border border-water bg-water-wash px-2.5 py-1 text-xs font-semibold capitalize text-water">
              {trackedReport.status}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-ink">
            {trackedReport.description}
          </p>
          <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-muted">{t.location}</dt>
              <dd className="font-semibold text-ink">{trackedReport.landmark}</dd>
            </div>
            <div>
              <dt className="text-muted">People</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {trackedReport.peopleAffected}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t.filed}</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {formatTimeIST(trackedReport.createdAt)} IST
              </dd>
            </div>
          </dl>
          <p className="border-l-2 border-water bg-water-wash px-3 py-1.5 text-xs text-ink">
            {t.identityNote}
          </p>
        </section>
      ) : complaint ? (
        <section className="space-y-4 rounded-sm border border-rule bg-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rule pb-3">
            <div>
              <p className="font-display text-sm font-bold tabular-nums text-muted">
                {complaint.id} · {shortZoneLabel(complaint.zoneId)}
              </p>
              <h2 className="font-display text-2xl font-bold text-ink">
                {getCategoryLabel(complaint.category, lang)}
              </h2>
            </div>
            <span
              className={`rounded-sm border px-2 py-1 text-xs font-semibold ${
                complaint.status === "closed"
                  ? "border-rule bg-canvas text-ink"
                  : complaint.escalatedToSenior && complaint.status !== "replied"
                  ? "border-critical bg-critical-subtle text-critical"
                  : "border-water bg-water-wash text-water"
              }`}
            >
              {COMPLAINT_STATUS_LABELS[complaint.status][lang]}
            </span>
          </div>

          {/* 4-Stage Progress Bar */}
          <ol className="grid grid-cols-2 divide-x divide-y divide-rule border border-rule text-xs sm:grid-cols-4 sm:divide-y-0">
            {COMPLAINT_STATUS_ORDER.map((stage, idx) => {
              const reached = idx <= currentStageIndex;
              const isCurrent = idx === currentStageIndex;
              return (
                <li
                  key={stage}
                  className={`px-3 py-2.5 ${
                    isCurrent
                      ? "bg-water-wash font-bold text-water"
                      : reached
                      ? "bg-canvas font-medium text-ink"
                      : "bg-panel text-muted"
                  }`}
                >
                  <span className="font-display text-xs font-bold tabular-nums">
                    {idx + 1}.{" "}
                  </span>
                  {COMPLAINT_STATUS_LABELS[stage][lang]}
                </li>
              );
            })}
          </ol>

          {complaint.escalatedToSenior && complaint.status !== "closed" && (
            <div className="border-l-[3px] border-critical bg-critical-subtle px-3 py-2 text-xs text-ink">
              <p className="font-semibold text-critical">{t.escalatedTitle}</p>
              <p className="text-muted">{t.escalatedSub}</p>
            </div>
          )}

          {/* Details (never includes complainantName or complainantPhone) */}
          <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-muted">{t.dept}</dt>
              <dd className="font-semibold text-ink">{complaint.department}</dd>
            </div>
            <div>
              <dt className="text-muted">{t.location}</dt>
              <dd className="font-semibold text-ink">{complaint.locationText}</dd>
            </div>
            <div>
              <dt className="text-muted">{t.filed}</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {formatTimeIST(complaint.createdAt)} IST
              </dd>
            </div>
          </dl>

          <p className="text-sm leading-relaxed text-ink">{complaint.description}</p>

          <p className="border-l-2 border-water bg-water-wash px-3 py-1.5 text-xs text-ink">
            {t.identityNote}
          </p>

          {/* Replies */}
          <div className="space-y-2 border-t border-rule pt-3">
            <h3 className="font-display text-base font-bold text-ink">{t.replies}</h3>
            {complaint.replies.length === 0 ? (
              <p className="text-xs text-muted">{t.noReplies}</p>
            ) : (
              <div className="divide-y divide-rule border border-rule">
                {complaint.replies.map((rep) => (
                  <div key={rep.id} className="space-y-1 px-3 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-muted">
                      <span className="font-semibold text-ink">{rep.author}</span>
                      <span>{formatTimeIST(rep.createdAt)} IST</span>
                    </div>
                    <p className="text-sm text-ink">{rep.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {complaint.closeReason && (
            <div className="border-t border-rule pt-3 text-xs">
              <p className="font-semibold text-ink">{t.closedReason}</p>
              <p className="mt-0.5 text-muted">{complaint.closeReason}</p>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
