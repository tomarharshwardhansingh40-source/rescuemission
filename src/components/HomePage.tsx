"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, PhoneCall } from "lucide-react";

const STORY_STEPS = [
  {
    num: "01",
    label: "Report",
    title: "Every plea reaches the board in plain words.",
    body: "Residents and field volunteers send SOS messages in Hindi, English, or Hinglish—even with low detail. Each report gets a tracking ID immediately, and life-threatening emergencies always lead with Call 112.",
    image: "/images/story-report.jpg",
    alt: "Monsoon floodwater surrounding homes in Assam, India",
    creditName: "Pradip Nemane · CC BY-SA 4.0",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Assam_flood_in_2015.jpg",
    linkHref: "/help",
    linkLabel: "Send a help request",
  },
  {
    num: "02",
    label: "Verify",
    title: "Noise is separated from urgency before anyone moves.",
    body: "Duplicate reports are merged without double-counting families. Every area is scored out of 100 with visible reasons, and quiet hazard zones are flagged for a check team—never assumed safe.",
    image: "/images/story-verify.jpg",
    alt: "Officers reviewing flood rescue operations during the 2018 Kerala floods",
    creditName: "Kannan Shanmugam · CC BY-SA 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:2018_kerala_flood_Rescue_operation_meeting_at_night_Kollam.jpg",
    linkHref: "/zones",
    linkLabel: "Inspect zone scoring",
  },
  {
    num: "03",
    label: "Route",
    title: "Nearby needs are grouped to the nearest free unit.",
    body: "Similar reports within 1 km cluster into one problem area on the Indore survey map. Rescue boats, teams, ambulances, and supplies are matched by distance and flood access—never pulling a busy unit.",
    image: "/images/story-route.jpg",
    alt: "Aerial view of flooded roads and water corridors during the Chennai floods",
    creditName: "Veethika · CC BY-SA 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Aerial_view_of_Chennai_during_floods_-_2.jpg",
    linkHref: "/areas",
    linkLabel: "View grouped areas",
  },
  {
    num: "04",
    label: "Rescue",
    title: "Officers approve every dispatch. Every action stays on record.",
    body: "Nothing leaves staging until an authorized officer clicks Confirm. Unacknowledged alerts and complaints escalate automatically after 30 seconds in demo mode, and every decision writes to the duty log.",
    image: "/images/story-rescue.jpg",
    alt: "Flood relief boat and rescue personnel operating in flooded streets",
    creditName: "Ministry of Defence · GODL-India",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Army_flood_relief_and_rescue_operations,_in_Chennai_on_November_17,_2015.jpg",
    linkHref: "/officer",
    linkLabel: "Enter officer room",
  },
];

export function HomePage() {
  return (
    <div className="w-full overflow-x-hidden bg-canvas text-ink">
      {/* FULL-SCREEN HERO */}
      <section className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-water-deep text-panel">
        <img
          src="/images/hero-flood-rescue.jpg"
          alt="NDRF rescue boat evacuating families during flooding in India"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Deep maroon scrim for sharp contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ backgroundColor: "rgba(74, 19, 26, 0.72)" }}
        />

        {/* Hero header */}
        <header className="relative z-10 flex w-full items-center justify-between gap-3 border-b border-white/15 px-4 py-3.5 sm:px-8">
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-xl font-bold leading-none tracking-tight text-panel sm:text-2xl">
              RescueMission
            </span>
            <span className="hidden text-xs text-[#EEDAD8] sm:inline">
              Indore district · simulated demo
            </span>
          </div>
          <a
            href="tel:112"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-critical bg-critical px-3.5 py-2 text-sm font-semibold text-panel transition-colors hover:bg-[#b52727]"
          >
            <PhoneCall className="h-4 w-4" />
            Call 112
          </a>
        </header>

        {/* Hero headline + two actions */}
        <div className="relative z-10 mx-auto w-full max-w-[1120px] px-5 py-16 sm:px-8">
          <div className="max-w-[740px] space-y-6">
            <p className="inline-block border-b-2 border-marigold pb-1 font-display text-sm font-semibold tracking-wide text-marigold">
              राहत समन्वय · District rescue demo (Simulated)
            </p>

            <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.03] tracking-tight text-panel sm:text-6xl lg:text-7xl">
              When the water rises, every minute counts.
            </h1>

            <p className="max-w-[540px] text-lg leading-relaxed text-[#F8EEE8] sm:text-xl">
              Report, verify, route, and rescue across Indore district with clear
              priorities and officer-approved dispatch.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Link
                href="/help"
                className="flex min-h-[58px] items-center justify-center rounded-sm border border-marigold bg-marigold px-8 py-3.5 font-display text-xl font-bold text-water-deep transition-colors hover:bg-[#db7b1c]"
              >
                I need help
              </Link>
              <Link
                href="/officer"
                className="flex min-h-[58px] items-center justify-center rounded-sm border border-white/80 bg-white/10 px-8 py-3.5 font-display text-xl font-bold text-panel transition-colors hover:bg-panel hover:text-water-deep"
              >
                Officer room
              </Link>
            </div>

            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 pt-4 text-sm text-[#EEDAD8] hover:text-panel"
            >
              <ArrowDown className="h-4 w-4 text-marigold" />
              Scroll to see how it works
            </a>
          </div>
        </div>

        {/* Gentle wave divider along the bottom of the hero */}
        <div className="relative z-10 w-full overflow-hidden leading-none" aria-hidden="true">
          <div className="waterline-track-slow -mb-7 opacity-45">
            <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="block h-12 w-full sm:h-16">
              <path
                fill="#6E1F28"
                d="M0,40 C180,10 360,70 540,40 C720,10 900,70 1080,40 C1260,10 1350,55 1440,40 L1440,80 L0,80 Z"
              />
            </svg>
          </div>
          <div className="waterline-track">
            <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="block h-12 w-full sm:h-16">
              <path
                fill="#FFF9F2"
                d="M0,44 C240,12 480,74 720,44 C960,14 1200,72 1440,44 L1440,80 L0,80 Z"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* SCROLL STORY: REPORT -> VERIFY -> ROUTE -> RESCUE */}
      <div id="how-it-works" className="waterline-contours">
        <div className="mx-auto max-w-[1160px] divide-y divide-rule px-5 sm:px-8">
          {STORY_STEPS.map((step, index) => {
            const reverse = index % 2 === 1;
            return (
              <section
                key={step.num}
                className="grid grid-cols-1 items-center gap-8 py-14 lg:grid-cols-12 lg:gap-12 lg:py-20"
              >
                {/* Photo block */}
                <figure
                  className={`space-y-2 lg:col-span-7 ${
                    reverse ? "lg:order-2" : "lg:order-1"
                  }`}
                >
                  <div className="overflow-hidden rounded-sm border border-rule bg-water-deep">
                    <img
                      src={step.image}
                      alt={step.alt}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover"
                    />
                  </div>
                  <figcaption className="text-xs text-muted">
                    Photo:{" "}
                    <a
                      href={step.creditUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-water"
                    >
                      {step.creditName} · Wikimedia Commons
                    </a>
                  </figcaption>
                </figure>

                {/* Narrative block */}
                <div
                  className={`space-y-4 lg:col-span-5 ${
                    reverse ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-5xl font-extrabold leading-none tabular-nums text-marigold-ink sm:text-6xl">
                      {step.num}
                    </span>
                    <span className="border-b-2 border-water pb-0.5 font-display text-xl font-bold text-water">
                      {step.label}
                    </span>
                  </div>

                  <h2 className="font-display text-3xl font-bold leading-tight text-ink sm:text-4xl">
                    {step.title}
                  </h2>

                  <p className="text-base leading-relaxed text-muted">
                    {step.body}
                  </p>

                  <Link
                    href={step.linkHref}
                    className="inline-flex items-center gap-1.5 pt-1 text-base font-semibold text-water hover:underline"
                  >
                    {step.linkLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* CLOSING MAROON BAND */}
      <footer className="border-t border-water-deep bg-water text-panel">
        <div className="mx-auto max-w-[1160px] space-y-6 px-5 py-12 sm:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="space-y-2">
              <h2 className="font-display text-3xl font-bold leading-tight text-panel">
                Ready to test the Indore flood drill?
              </h2>
              <p className="text-sm text-[#EEDAD8]">
                Simulated exercise only. Does not contact real authorities or emergency services.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/help"
                className="rounded-sm border border-marigold bg-marigold px-5 py-3 font-display text-lg font-bold text-water-deep hover:bg-[#db7b1c]"
              >
                I need help
              </Link>
              <Link
                href="/officer"
                className="rounded-sm border border-panel px-5 py-3 font-display text-lg font-bold text-panel hover:bg-panel hover:text-water-deep"
              >
                Officer room
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-5 text-xs text-[#EEDAD8]">
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Link href="/reports" className="hover:text-panel hover:underline">
                Report a problem
              </Link>
              <Link href="/track" className="hover:text-panel hover:underline">
                Track my report
              </Link>
              <Link href="/complaints" className="hover:text-panel hover:underline">
                File a complaint
              </Link>
              <a href="tel:112" className="font-semibold text-panel underline">
                Call 112
              </a>
            </div>
            <span>
              Hero photo:{" "}
              <a
                href="https://commons.wikimedia.org/wiki/File:NDRF_in_Bihar_Flood.jpg"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-panel"
              >
                Kumarrakajee · CC BY-SA 3.0 · Wikimedia Commons
              </a>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
