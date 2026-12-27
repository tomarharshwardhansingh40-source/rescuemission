"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { GeoPoint, Report, Resource, Zone } from "@/types/rescue";

export interface RegionMapProps {
  variant?: "full" | "mini";
  zones: Zone[];
  reports?: Report[];
  resources?: Resource[];
  selectedZoneId?: string | null;
  onSelectZone?: (zoneId: string) => void;
  /** Used in mini variant to show one focus region and its direct neighbours */
  focusZoneId?: string;
  /** Optional point to pan to when coming from /areas */
  focusCenter?: GeoPoint | null;
  heightClassName?: string;
  /** Show layer controls & inspector in full variant */
  showInspector?: boolean;
  /** Allow toggling link states for live path testing */
  showLinkControls?: boolean;
}

const RegionMapInner = dynamic(() => import("./RegionMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[140px] w-full items-center justify-center bg-[#EDE3DB] text-xs text-muted">
      Loading region map...
    </div>
  ),
});

/**
 * Single unified reusable map component replacing DistrictMapInner,
 * RescueMapInner, and MiniMapInner.
 * Mini maps lazy-load only when scrolled into view and stay non-draggable.
 */
export function RegionMap(props: RegionMapProps) {
  const isMini = props.variant === "mini";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(!isMini);

  useEffect(() => {
    if (!isMini || visible) return;
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isMini, visible]);

  return (
    <div
      ref={containerRef}
      className={`w-full min-w-0 ${isMini ? props.heightClassName ?? "h-[155px]" : ""}`}
    >
      {visible ? (
        <RegionMapInner {...props} />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#EDE3DB] text-xs text-muted">
          Map loads when visible
        </div>
      )}
    </div>
  );
}
