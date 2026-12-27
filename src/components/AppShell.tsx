"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  FileText,
  Home,
  Layers,
  Map as MapIcon,
  MapPin,
  MessageSquareWarning,
  MoreHorizontal,
  Radio,
  RotateCcw,
  Truck,
  Waves,
} from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { HelpDeskPanel } from "@/components/HelpDeskPanel";

interface ClockContextValue {
  nowMs: number;
  sessionStartMs: number;
  elapsedSessionMinutes: number;
}

const ClockContext = React.createContext<ClockContextValue>({
  nowMs: Date.now(),
  sessionStartMs: Date.now(),
  elapsedSessionMinutes: 0,
});

export function useDutyClock(): ClockContextValue {
  return React.useContext(ClockContext);
}

const PUBLIC_PATHS = new Set([
  "/",
  "/help",
  "/complaints",
  "/track",
  "/officer/login",
]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, actions } = useRescueStore();

  const isPublicPage = PUBLIC_PATHS.has(pathname);

  const [clockIST, setClockIST] = useState("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toolsOpen, setToolsOpen] = useState(false);
  const sessionStartRef = useRef<number>(Date.now());
  const autoEscalatedRef = useRef<Set<string>>(new Set());
  const autoEscalatedComplaintsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setNowMs(now.getTime());
      setClockIST(
        now.toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
      );
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Global 30-second auto-escalation for unacknowledged alerts and unreplied complaints
  useEffect(() => {
    for (const alert of state.alerts) {
      if (
        (alert.status === "delivered" || alert.status === "pending") &&
        !autoEscalatedRef.current.has(alert.id)
      ) {
        const createdMs = new Date(alert.createdAt).getTime();
        if (createdMs >= sessionStartRef.current - 2000 && nowMs - createdMs >= 30_000) {
          autoEscalatedRef.current.add(alert.id);
          actions.escalateAlert(alert.id);
        }
      }
    }
    for (const complaint of state.complaints) {
      if (
        (complaint.status === "received" || complaint.status === "under_review") &&
        !complaint.escalatedToSenior &&
        !autoEscalatedComplaintsRef.current.has(complaint.id)
      ) {
        const createdMs = new Date(complaint.createdAt).getTime();
        if (createdMs >= sessionStartRef.current - 2000 && nowMs - createdMs >= 30_000) {
          autoEscalatedComplaintsRef.current.add(complaint.id);
          actions.escalateComplaint(complaint.id);
        }
      }
    }
  }, [nowMs, state.alerts, state.complaints, actions]);

  const counts = useMemo(() => {
    return {
      reportsPending: state.reports.filter(
        (r) => r.status === "unverified" || r.status === "duplicate"
      ).length,
      criticalZones: state.zones.filter((z) => z.severity === "critical").length,
      unackedAlerts: state.alerts.filter((a) => a.status !== "acknowledged").length,
      openComplaints: state.complaints.filter((c) => c.status !== "closed").length,
    };
  }, [state.reports, state.zones, state.alerts, state.complaints]);

  const [syncStatus, setSyncStatus] = useState<"checking" | "supabase" | "local">("checking");

  // Poll shared Supabase officer data every 6 seconds when on officer pages
  useEffect(() => {
    if (isPublicPage) return;
    let active = true;

    const pull = async () => {
      try {
        const res = await fetch("/api/officer/data", { cache: "no-store" });
        if (!res.ok) {
          if (active) setSyncStatus("local");
          return;
        }
        const data = await res.json();
        if (!active) return;
        if (!data?.configured) {
          setSyncStatus("local");
          return;
        }
        setSyncStatus("supabase");

        const repliesByComplaint = new Map<
          string,
          Array<{ id: string; author: string; message: string; createdAt: string }>
        >();
        for (const rep of Array.isArray(data.replies) ? data.replies : []) {
          const cid = String(rep.complaint_id ?? "");
          if (!cid) continue;
          const list = repliesByComplaint.get(cid) ?? [];
          list.push({
            id: String(rep.id),
            author: String(rep.author ?? "Officer"),
            message: String(rep.message ?? ""),
            createdAt: String(rep.created_at ?? new Date().toISOString()),
          });
          repliesByComplaint.set(cid, list);
        }

        const mappedReports = (Array.isArray(data.reports) ? data.reports : []).map(
          (r: Record<string, unknown>) => ({
            id: String(r.id),
            zoneId: String(r.zone_id ?? "Z-01"),
            disasterType: String(r.disaster_type ?? "flood") as import("@/types/rescue").DisasterType,
            title: String(r.title ?? "Shared report"),
            description: String(r.description ?? ""),
            reporterName: String(r.reporter_name ?? (r.is_anonymous ? "Anonymous" : "Citizen")),
            reporterPhone: String(r.reporter_phone ?? "Private"),
            source: "web" as const,
            location: { lat: 22.7186, lng: 75.8548 },
            landmark: String(r.landmark ?? ""),
            peopleAffected: Number(r.people_affected ?? 1),
            vulnerableCount: Number(r.vulnerable_count ?? 0),
            needs: Array.isArray(r.needs) ? (r.needs as import("@/types/rescue").ReportNeed[]) : ["evacuation"],
            waterDepthCm: 0,
            immediateLifeThreat: Boolean(r.immediate_life_threat),
            status: String(r.status ?? "unverified") as import("@/types/rescue").VerificationStatus,
            confidence: 85,
            createdAt: String(r.created_at ?? new Date().toISOString()),
            updatedAt: String(r.updated_at ?? new Date().toISOString()),
            notes: r.notes ? String(r.notes) : undefined,
          })
        );

        const mappedComplaints = (Array.isArray(data.complaints) ? data.complaints : []).map(
          (c: Record<string, unknown>) => ({
            id: String(c.id),
            category: String(c.category ?? "other") as import("@/types/rescue").ComplaintCategory,
            zoneId: String(c.zone_id ?? "Z-01"),
            locationText: String(c.location_text ?? ""),
            department: String(c.department ?? ""),
            description: String(c.description ?? ""),
            lifeThreatening: Boolean(c.life_threatening),
            complainantName: c.complainant_name ? String(c.complainant_name) : undefined,
            complainantPhone: c.complainant_phone ? String(c.complainant_phone) : undefined,
            isAnonymous: Boolean(c.is_anonymous),
            status: String(c.status ?? "received") as import("@/types/rescue").ComplaintStatus,
            escalatedToSenior: Boolean(c.escalated_to_senior),
            escalatedAt: c.escalated_at ? String(c.escalated_at) : undefined,
            replies: repliesByComplaint.get(String(c.id)) ?? [],
            closeReason: c.close_reason ? String(c.close_reason) : undefined,
            closedAt: c.closed_at ? String(c.closed_at) : undefined,
            createdAt: String(c.created_at ?? new Date().toISOString()),
            updatedAt: String(c.updated_at ?? new Date().toISOString()),
          })
        );

        if (mappedReports.length > 0 || mappedComplaints.length > 0) {
          actions.syncSharedRecords(mappedReports, mappedComplaints);
        }
      } catch {
        if (active) setSyncStatus("local");
      }
    };

    pull();
    const timer = window.setInterval(pull, 6000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isPublicPage, actions]);

  const elapsedSessionMinutes = Math.max(
    0,
    Math.floor((nowMs - sessionStartRef.current) / 60_000)
  );

  const clockValue = useMemo(
    () => ({
      nowMs,
      sessionStartMs: sessionStartRef.current,
      elapsedSessionMinutes,
    }),
    [nowMs, elapsedSessionMinutes]
  );

  // Calm public layout (subtle contour canvas; solid white forms inside)
  if (isPublicPage) {
    return (
      <ClockContext.Provider value={clockValue}>
        <div
          className={`min-h-screen w-full overflow-x-hidden text-ink ${
            pathname === "/" ? "bg-canvas" : "waterline-contours"
          }`}
        >
          {pathname !== "/" && (
            <header className="border-b border-rule bg-linen text-ink">
              <div className="mx-auto flex max-w-[760px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
                <Link
                  href="/"
                  className="font-display text-xl font-bold leading-none text-ink hover:text-water"
                >
                  RescueMission
                </Link>
                <Link
                  href="/"
                  className="text-sm font-medium text-water hover:underline"
                >
                  Home
                </Link>
              </div>
            </header>
          )}
          <main className="w-full min-w-0 pb-16 sm:pb-0">{children}</main>
          <HelpDeskPanel mode="public" />
        </div>
      </ClockContext.Provider>
    );
  }

  const navItems = [
    {
      href: "/officer",
      label: "Overview",
      icon: Home,
      match: pathname === "/officer",
      badge: undefined as number | undefined,
      tone: "neutral" as const,
    },
    {
      href: "/map",
      label: "Map",
      icon: MapIcon,
      match: pathname.startsWith("/map"),
      badge: undefined as number | undefined,
      tone: "neutral" as const,
    },
    {
      href: "/areas",
      label: "Similar areas",
      icon: Layers,
      match: pathname.startsWith("/areas"),
      badge: undefined as number | undefined,
      tone: "neutral" as const,
    },
    {
      href: "/silent",
      label: "Silent zones",
      icon: Radio,
      match: pathname.startsWith("/silent"),
      badge: undefined as number | undefined,
      tone: "warning" as const,
    },
    {
      href: "/reports",
      label: "Reports",
      icon: FileText,
      match: pathname.startsWith("/reports"),
      badge: counts.reportsPending,
      tone: "warning" as const,
    },
    {
      href: "/zones",
      label: "Zones",
      icon: MapPin,
      match: pathname.startsWith("/zones"),
      badge: counts.criticalZones,
      tone: "critical" as const,
    },
    {
      href: "/resources",
      label: "Resources",
      icon: Truck,
      match: pathname.startsWith("/resources"),
      badge: undefined as number | undefined,
      tone: "neutral" as const,
    },
    {
      href: "/alerts",
      label: "Alerts",
      icon: Bell,
      match: pathname.startsWith("/alerts"),
      badge: counts.unackedAlerts,
      tone: "critical" as const,
    },
    {
      href: "/analysis",
      label: "Analysis",
      icon: BarChart3,
      match: pathname.startsWith("/analysis"),
      badge: undefined as number | undefined,
      tone: "neutral" as const,
    },
    {
      href: "/complaints/officer",
      label: "Complaints",
      icon: MessageSquareWarning,
      match: pathname.startsWith("/complaints/officer"),
      badge: counts.openComplaints,
      tone: "warning" as const,
    },
  ];

  const badgeClass = (tone: "neutral" | "warning" | "critical") => {
    if (tone === "critical") return "border-critical bg-[#FDECEC] text-critical";
    if (tone === "warning") return "border-warning bg-[#FEF3E3] text-warning-ink";
    return "border-rule bg-canvas text-ink";
  };

  return (
    <ClockContext.Provider value={clockValue}>
      <div className="waterline-contours flex min-h-screen w-full overflow-x-hidden text-ink">
        {/* Warm light linen left sidebar (desktop) */}
        <aside
          aria-label="Officer navigation"
          className="sticky top-0 hidden h-screen w-[200px] shrink-0 flex-col border-r border-rule bg-linen text-ink md:flex"
        >
          <div className="border-b border-rule px-4 py-4">
            <Link href="/officer" className="block">
              <span className="font-display text-xl font-bold leading-none text-ink">
                RescueMission
              </span>
              <span className="mt-1 block text-xs text-muted">
                Officer room
              </span>
            </Link>
          </div>

          <nav className="flex-1 py-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.match ? "page" : undefined}
                  className={`relative flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                    item.match
                      ? "bg-linen-active text-ink font-semibold"
                      : "text-ink hover:bg-water-wash"
                  }`}
                >
                  {item.match && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[3px] bg-marigold"
                    />
                  )}
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 ${
                        item.match ? "text-water" : "text-muted"
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      className={`rounded-sm border px-1.5 py-[1px] font-display text-xs font-bold leading-tight tabular-nums ${badgeClass(
                        item.tone
                      )}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-rule px-4 py-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <Link href="/" className="font-semibold text-water hover:underline">
                Public home
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/auth/logout", { method: "POST" });
                  window.location.href = "/officer/login";
                }}
                className="font-medium text-muted hover:text-ink hover:underline"
              >
                Log out
              </button>
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-muted">
              Simulated data only. No real services contacted.
            </p>
          </div>
        </aside>

        {/* Main content column */}
        <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
          {/* Calm compact officer header with tools tucked behind a click */}
          <header className="sticky top-0 z-30 border-b border-rule bg-panel">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
              <div className="flex min-w-0 items-baseline gap-2.5">
                <Link
                  href="/officer"
                  className="font-display text-lg font-bold leading-none text-ink md:hidden"
                >
                  RescueMission
                </Link>
                <span className="truncate text-xs text-muted sm:hidden">
                  {syncStatus === "supabase" ? "Live DB" : "Local only"}
                </span>
                <span className="hidden truncate text-sm text-muted sm:inline">
                  {syncStatus === "supabase"
                    ? "Shared DB live"
                    : "Saved on this device only"}
                </span>
              </div>

              <div className="relative flex shrink-0 items-center gap-2">
                {clockIST && (
                  <span className="hidden font-display text-sm font-semibold tabular-nums text-muted sm:inline">
                    {clockIST} IST
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setToolsOpen((v) => !v)}
                  aria-expanded={toolsOpen}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
                >
                  <MoreHorizontal className="h-4 w-4" />
                  Tools
                </button>

                {toolsOpen && (
                  <div className="absolute right-0 top-10 z-40 w-52 divide-y divide-rule rounded-sm border border-ink bg-panel">
                    <button
                      type="button"
                      onClick={() => {
                        actions.simulateFloodWave();
                        setToolsOpen(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-water hover:bg-water-wash"
                    >
                      <Waves className="h-4 w-4" />
                      Simulate flood surge
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        autoEscalatedRef.current.clear();
                        autoEscalatedComplaintsRef.current.clear();
                        sessionStartRef.current = Date.now();
                        actions.resetDemoData();
                        setToolsOpen(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-canvas"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Reset demo data
                    </button>
                    <Link
                      href="/silent"
                      onClick={() => setToolsOpen(false)}
                      className="block px-3 py-2.5 text-sm text-ink hover:bg-canvas md:hidden"
                    >
                      Silent zones
                    </Link>
                    <Link
                      href="/areas"
                      onClick={() => setToolsOpen(false)}
                      className="block px-3 py-2.5 text-sm text-ink hover:bg-canvas md:hidden"
                    >
                      Similar areas
                    </Link>
                    <Link
                      href="/analysis"
                      onClick={() => setToolsOpen(false)}
                      className="block px-3 py-2.5 text-sm text-ink hover:bg-canvas md:hidden"
                    >
                      Analysis
                    </Link>
                    <Link
                      href="/"
                      onClick={() => setToolsOpen(false)}
                      className="block px-3 py-2.5 text-sm text-muted hover:bg-canvas hover:text-ink"
                    >
                      Go to public home
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="w-full min-w-0 flex-1">{children}</main>
          <HelpDeskPanel mode="officer" />
        </div>

        {/* Clean 5-item bottom bar on mobile (warm linen + saffron active rule) */}
        <nav
          aria-label="Mobile officer navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-5 border-t border-rule bg-linen text-ink md:hidden"
        >
          {[navItems[0], navItems[1], navItems[4], navItems[6], navItems[7]].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.match ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  item.match ? "bg-linen-active text-water font-semibold" : "text-ink"
                }`}
              >
                {item.match && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[3px] bg-marigold"
                  />
                )}
                <Icon className="h-[18px] w-[18px]" />
                <span className="leading-none">{item.label}</span>
                {typeof item.badge === "number" &&
                  item.badge > 0 &&
                  item.tone === "critical" && (
                    <span className="absolute right-3 top-1.5 h-2 w-2 rounded-sm bg-critical" />
                  )}
              </Link>
            );
          })}
        </nav>
      </div>
    </ClockContext.Provider>
  );
}
