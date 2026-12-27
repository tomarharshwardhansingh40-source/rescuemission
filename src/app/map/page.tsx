import React, { Suspense } from "react";
import { MapPage } from "@/components/MapPage";

export default function MapRoute() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted">Loading district map...</div>
      }
    >
      <MapPage />
    </Suspense>
  );
}
