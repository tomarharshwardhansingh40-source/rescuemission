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
    <div className="flex h-full min-h-[420px] w-full items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-sm text-slate-400">
      Loading dark Indore map...
    </div>
  ),
});

export function RescueMap(props: RescueMapProps) {
  return <RescueMapInner {...props} />;
}
