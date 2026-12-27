"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRescueStore } from "@/lib/store";
import { clusterReportsIntoProblemAreas } from "@/lib/clusters";
import { DistrictMap } from "@/components/DistrictMap";

export function MapPage() {
  const { state } = useRescueStore();
  const searchParams = useSearchParams();

  const distParam = Number(searchParams.get("dist"));
  const distanceKm = Number.isFinite(distParam) && distParam > 0 ? distParam : 1;
  const latParam = Number(searchParams.get("lat"));
  const lngParam = Number(searchParams.get("lng"));
  const areaId = searchParams.get("area");

  const focusCenter = useMemo(() => {
    if (Number.isFinite(latParam) && Number.isFinite(lngParam) && latParam !== 0 && lngParam !== 0) {
      return { lat: latParam, lng: lngParam };
    }
    return null;
  }, [latParam, lngParam]);

  const problemAreas = useMemo(
    () => clusterReportsIntoProblemAreas(state.reports, state.zones, distanceKm),
    [state.reports, state.zones, distanceKm]
  );

  return (
    <div className="space-y-3 px-3.5 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            District map
          </h1>
          <p className="text-sm text-muted">
            Whole Indore district showing problem areas, silent zones, shelters and units.
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm font-medium">
          <Link href="/areas" className="text-water hover:underline">
            Similar areas
          </Link>
          <Link href="/silent" className="text-water hover:underline">
            Silent zones
          </Link>
        </div>
      </div>

      <DistrictMap
        zones={state.zones}
        problemAreas={problemAreas}
        resources={state.resources}
        focusCenter={focusCenter}
        selectedAreaId={areaId}
        distanceKm={distanceKm}
      />
    </div>
  );
}
