"use client";

import dynamic from "next/dynamic";
import type { ProblemArea } from "@/lib/clusters";
import type { GeoPoint, Resource, Zone } from "@/types/rescue";

export interface DistrictMapProps {
  zones: Zone[];
  problemAreas: ProblemArea[];
  resources: Resource[];
  focusCenter: GeoPoint | null;
  selectedAreaId: string | null;
  distanceKm: number;
}

const DistrictMapInner = dynamic(() => import("./DistrictMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[520px] w-full items-center justify-center bg-[#DFE6E9] text-sm text-muted">
      Loading Indore district map...
    </div>
  ),
});

export function DistrictMap(props: DistrictMapProps) {
  return <DistrictMapInner {...props} />;
}
