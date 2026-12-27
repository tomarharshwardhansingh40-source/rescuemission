"use client";

import React from "react";
import Link from "next/link";
import { PhoneCall } from "lucide-react";

export function HomePage() {
  return (
    <div className="mx-auto flex min-h-screen max-w-[640px] flex-col justify-center px-5 py-10 sm:px-8">
      <div className="space-y-8">
        <div className="space-y-2">
          <h1 className="font-display text-4xl font-bold leading-none tracking-tight text-ink sm:text-5xl">
            RescueMission
          </h1>
          <p className="text-base text-muted sm:text-lg">
            Indore district flood help. Demo data only — does not contact real services.
          </p>
        </div>

        {/* Only two large primary buttons */}
        <div className="grid grid-cols-1 gap-4">
          <Link
            href="/help"
            className="flex min-h-[76px] items-center justify-center rounded-sm border border-critical bg-critical px-6 py-5 text-center font-display text-2xl font-bold tracking-tight text-panel transition-colors hover:bg-[#a92020] sm:text-3xl"
          >
            I need help
          </Link>

          <Link
            href="/reports"
            className="flex min-h-[76px] items-center justify-center rounded-sm border border-water bg-water px-6 py-5 text-center font-display text-2xl font-bold tracking-tight text-panel transition-colors hover:bg-[#245974] sm:text-3xl"
          >
            Report a problem
          </Link>
        </div>

        {/* Three smaller links */}
        <nav
          aria-label="More options"
          className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-rule pt-6 text-base font-medium"
        >
          <Link href="/track" className="text-water hover:underline">
            Track my report
          </Link>
          <Link href="/complaints" className="text-water hover:underline">
            File a complaint
          </Link>
          <Link href="/officer" className="text-ink hover:underline">
            Officer view
          </Link>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-sm text-muted">
          <span>In immediate danger? Call 112.</span>
          <a
            href="tel:112"
            className="inline-flex items-center gap-1.5 font-semibold text-critical hover:underline"
          >
            <PhoneCall className="h-4 w-4" />
            Call 112
          </a>
        </div>
      </div>
    </div>
  );
}
