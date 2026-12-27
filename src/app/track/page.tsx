import React, { Suspense } from "react";
import { TrackComplaintPage } from "@/components/TrackComplaintPage";

export default function TrackRoute() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[760px] p-6 text-sm text-muted">
          Loading complaint tracker...
        </div>
      }
    >
      <TrackComplaintPage />
    </Suspense>
  );
}
