"use client";

import React from "react";
import Link from "next/link";
import { PhoneCall } from "lucide-react";

export function HomePage() {
  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#0E1B22] text-panel">
      {/* Locally saved Wikimedia Commons flood rescue photo */}
      <img
        src="/images/hero-flood-rescue.jpg"
        alt="Indian flood rescue boat evacuating residents during monsoon flooding"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Flat dark overlay for high text contrast */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[#0D1920]/65"
      />

      {/* Top bar: brand + always-visible Call 112 */}
      <header className="relative z-10 flex w-full items-center justify-between gap-3 border-b border-white/20 px-4 py-3 sm:px-8">
        <span className="font-display text-xl font-bold leading-none tracking-tight text-panel">
          RescueMission
        </span>
        <a
          href="tel:112"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-critical bg-critical px-3 py-1.5 text-sm font-semibold text-panel transition-colors hover:bg-[#a92020]"
        >
          <PhoneCall className="h-4 w-4" />
          Call 112
        </a>
      </header>

      {/* Main entrance content */}
      <div className="relative z-10 mx-auto w-full max-w-[780px] px-5 py-14 sm:px-8">
        <div className="space-y-6">
          <div className="space-y-3">
            <h1 className="font-display text-5xl font-bold leading-[1.02] tracking-tight text-panel sm:text-6xl">
              RescueMission
            </h1>
            <p className="max-w-[540px] text-lg leading-relaxed text-[#E9EEF0] sm:text-xl">
              Flood rescue coordination for Indore district — simulated demo with clear
              zone priorities and officer-approved dispatch.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/help"
              className="flex min-h-[58px] items-center justify-center rounded-sm border border-critical bg-critical px-7 py-3.5 text-center font-display text-xl font-bold text-panel transition-colors hover:bg-[#a92020]"
            >
              Get help or report
            </Link>

            <Link
              href="/officer"
              className="flex min-h-[58px] items-center justify-center rounded-sm border border-panel bg-panel px-7 py-3.5 text-center font-display text-xl font-bold text-ink transition-colors hover:bg-canvas"
            >
              Officer login
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-sm text-[#DCE5E9]">
            <Link href="/reports" className="underline underline-offset-4 hover:text-panel">
              Report a problem
            </Link>
            <Link href="/track" className="underline underline-offset-4 hover:text-panel">
              Track my report
            </Link>
            <Link
              href="/complaints"
              className="underline underline-offset-4 hover:text-panel"
            >
              File a complaint
            </Link>
          </div>
        </div>
      </div>

      {/* Footer with Wikimedia Commons attribution & demo notice */}
      <footer className="relative z-10 flex w-full flex-wrap items-center justify-between gap-2 border-t border-white/20 px-4 py-3 text-xs text-[#D3DFE4] sm:px-8">
        <span>Simulated demo only — does not contact real authorities or services.</span>
        <span>
          Photo:{" "}
          <a
            href="https://commons.wikimedia.org/wiki/File:NDRF_in_Bihar_Flood.jpg"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-panel"
          >
            Kumarrakajee · CC BY-SA 3.0 · Wikimedia Commons
          </a>
        </span>
      </footer>
    </div>
  );
}
