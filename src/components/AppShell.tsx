"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  FileText,
  Map as MapIcon,
  MapPin,
  MessageSquareWarning,
  RotateCcw,
  Truck,
  Waves,
} from "lucide-react";
import { useRescueStore } from "@/lib/store";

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

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, actions } = useRescueStore();

  const [clockIST, setClockIST] = useState("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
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
          second: "2-digit",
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
      freeUnits: state.resources.filter((r) => r.status === "available").length,
      unackedAlerts: state.alerts.filter((a) => a.status !== "acknowledged").length,
      openComplaints: state.complaints.filter((c) => c.status !== "closed").length,
    };
  }, [state.reports, state.zones, state.resources, state.alerts, state.complaints]);

  const navItems = [
    {
      href: "/",
      label: "Overview",
      icon: MapIcon,
      match: pathname === "/",
      badge: undefined as number | undefined,
      badgeTone: "neutral" as const,
    },
    {
      href: "/reports",
      label: "Reports",
      icon: FileText,
      match: pathname.startsWith("/reports"),
      badge: counts.reportsPending,
      badgeTone: "warning" as const,
    },
    {
      href: "/zones",
      label: "Zones",
      icon: MapPin,
      match: pathname.startsWith("/zones"),
      badge: counts.criticalZones,
      badgeTone: "critical" as const,
    },
    {
      href: "/resources",
      label: "Resources",
      icon: Truck,
      match: pathname.startsWith("/resources"),
      badge: counts.freeUnits,
      badgeTone: "neutral" as const,
    },
    {
      href: "/alerts",
      label: "Alerts",
      icon: Bell,
      match: pathname.startsWith("/alerts"),
      badge: counts.unackedAlerts,
      badgeTone: "critical" as const,
    },
    {
      href: "/complaints",
      label: "Complaints",
      shortLabel: "File",
      icon: MessageSquareWarning,
      match: pathname.startsWith("/complaints") || pathname.startsWith("/track"),
      badge: counts.openComplaints,
      badgeTone: "warning" as const,
    },
  ];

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

  const badgeClass = (tone: "neutral" | "warning" | "critical") => {
    if (tone === "critical") return "border-critical bg-[#FBEAEA] text-critical";
    if (tone === "warning") return "border-warning bg-[#FDF5E1] text-warning-ink";
    return "border-rule bg-canvas text-ink";
  };

  return (
    <ClockContext.Provider value={clockValue}>
      <div className="flex min-h-screen w-full overflow-x-hidden bg-canvas text-ink">
        {/* Slim left sidebar (desktop/tablet) */}
        <aside
          aria-label="Primary navigation"
          className="sticky top-0 hidden h-screen w-[68px] shrink-0 flex-col border-r border-rule bg-panel md:flex lg:w-[192px]"
        >
          <div className="border-b border-rule px-3 py-3 lg:px-4">
            <Link href="/" className="block">
              <span className="font-display text-xl font-bold leading-none tracking-tight text-ink">
                <span className="lg:hidden">RM</span>
                <span className="hidden lg:inline">RescueMission</span>
              </span>
              <span className="mt-1 hidden text-[11px] text-muted lg:block">
                Indore duty board
              </span>
            </Link>
          </div>

          <nav className="flex-1 divide-y divide-rule/60 py-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.match ? "page" : undefined}
                  className={`relative flex items-center justify-center gap-2.5 px-3 py-3 text-sm font-medium transition-colors lg:justify-between lg:px-4 ${
                    item.match
                      ? "bg-[#EBF3F7] text-ink"
                      : "text-muted hover:bg-[#F5F8F9] hover:text-ink"
                  }`}
                >
                  {item.match && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[3px] bg-water"
                    />
                  )}
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 ${
                        item.match ? "text-water" : "text-muted"
                      }`}
                    />
                    <span className="hidden lg:inline">{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      className={`hidden rounded-sm border px-1.5 py-[1px] font-display text-xs font-bold leading-tight tabular-nums lg:inline ${badgeClass(
                        item.badgeTone
                      )}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="hidden border-t border-rule px-4 py-3 text-[11px] leading-snug text-muted lg:block">
            Simulated data only. No real emergency services are contacted.
          </div>
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
          {/* Compact top duty bar */}
          <header className="sticky top-0 z-30 border-b border-rule bg-panel">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
              <div className="flex min-w-0 items-baseline gap-2.5">
                <Link
                  href="/"
                  className="font-display text-lg font-bold leading-none text-ink md:hidden"
                >
                  RescueMission
                </Link>
                <span className="text-xs font-medium text-ink">
                  Indore district flood duty board
                </span>
                <span className="hidden border-l border-rule pl-2.5 text-xs text-muted sm:inline">
                  Simulated exercise
                </span>
              </div>

              <div className="flex items-center gap-2">
                {clockIST && (
                  <span className="hidden font-display text-sm font-semibold tabular-nums text-ink sm:inline">
                    {clockIST} IST
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => actions.simulateFloodWave()}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-water bg-water px-2.5 py-1.5 text-xs font-medium text-panel transition-colors hover:bg-[#245974]"
                >
                  <Waves className="h-3.5 w-3.5" />
                  Simulate flood
                </button>
                <button
                  type="button"
                  onClick={() => {
                    autoEscalatedRef.current.clear();
                    autoEscalatedComplaintsRef.current.clear();
                    sessionStartRef.current = Date.now();
                    actions.resetDemoData();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-canvas"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset demo
                </button>
              </div>
            </div>
          </header>

          <main className="min-w-0 flex-1">{children}</main>
        </div>

        {/* Bottom navigation bar (mobile) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-6 border-t border-rule bg-panel md:hidden"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const mobileLabel = "shortLabel" in item && item.shortLabel ? item.shortLabel : item.label;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.match ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] font-medium ${
                  item.match ? "bg-[#EBF3F7] text-water" : "text-muted"
                }`}
              >
                {item.match && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px] bg-water"
                  />
                )}
                <Icon className="h-[17px] w-[17px]" />
                <span className="leading-none">{mobileLabel}</span>
                {typeof item.badge === "number" &&
                  item.badge > 0 &&
                  item.badgeTone === "critical" && (
                    <span className="absolute right-2 top-1.5 h-2 w-2 rounded-sm bg-critical" />
                  )}
              </Link>
            );
          })}
        </nav>
      </div>
    </ClockContext.Provider>
  );
}
