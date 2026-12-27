"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { GeoPoint } from "@/types/rescue";

export interface MiniMapProps {
  center: GeoPoint;
  radiusMeters?: number;
  colorHex: string;
  points?: GeoPoint[];
  dashed?: boolean;
  heightClassName?: string;
}

const MiniMapInner = dynamic(() => import("./MiniMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#DFE6E9] text-xs text-muted">
      Loading map...
    </div>
  ),
});

/**
 * Lazy-loaded, non-draggable mini map.
 * Only mounts Leaflet when scrolled into view via IntersectionObserver.
 */
export function MiniMap(props: MiniMapProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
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
  }, [visible]);

  return (
    <div
      ref={ref}
      className={`w-full overflow-hidden border-b border-rule bg-[#DFE6E9] ${
        props.heightClassName ?? "h-[150px]"
      }`}
    >
      {visible ? (
        <MiniMapInner {...props} />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-xs text-muted">
          Map loads when visible
        </div>
      )}
    </div>
  );
}
