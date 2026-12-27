"use client";

import dynamic from "next/dynamic";
import type { Report, Resource, Zone } from "@/types/rescue";

export interface RescueMapProps {
  zones: Zone[];
  reports: Report[];
  resources: Resource[];
  selectedZoneId: string | null;
  onSelectZone: (zoneId: string) => void;
  heightClassName?: string;
}

const RescueMapInner = dynamic(() => import("./RescueMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[320px] w-full items-center justify-center bg-[#DFE6E9] text-sm text-muted">
      Loading Indore survey map...
    </div>
  ),
});

export function RescueMap(props: RescueMapProps) {
  return <RescueMapInner {...props} />;
}
