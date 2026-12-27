"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, PhoneCall } from "lucide-react";

function ResponsivePhoto({
  name,
  alt,
  sizes,
  className,
  priority = false,
}: {
  name: string;
  alt: string;
  sizes: string;
  className: string;
  priority?: boolean;
}) {
  return (
    <picture className="absolute inset-0 block h-full w-full">
      <source
        type="image/webp"
        srcSet={`/images/${name}-640.webp 640w, /images/${name}-1280.webp 1280w, /images/${name}-1920.webp 1920w`}
        sizes={sizes}
      />
      <img
        src={`/images/${name}.jpg`}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "auto"}
        className={`h-full w-full ${className}`}
      />
    </picture>
  );
}

const HERO_CREDIT = {
  author: "Jocelyn Augustino / FEMA · Public domain",
  url: "https://commons.wikimedia.org/wiki/File:FEMA_-_14561_-_Photograph_by_Jocelyn_Augustino_taken_on_08-31-2005_in_Louisiana.jpg",
};

const PHOTO_SECTIONS = {
  help: {
    num: "01",
    label: "Help",
    hindi: "मदद चाहिए",
    title: "Ask for rescue in plain words.",
    body: "Choose the emergency type—flood, earthquake, cyclone, landslide, fire, building collapse, heatwave, or industrial accident—answer two short questions, and get a tracking ID. Life-threatening cases always show Call 112 first.",
    image: "sec-help-heli",
    alt: "Evacuees awaiting a flash-flood rescue helicopter in Grand Canyon",
    creditName: "Grand Canyon NPS · Public domain",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Bright_Angel_Flash_Flood_Helicopter_Evacuation_(55504268661).jpg",
    href: "/help",
    cta: "I need help",
  },
  report: {
    num: "02",
    label: "Report",
    hindi: "समस्या बताएं",
    title: "Flag fires, rising water, blocked roads, or unsafe zones.",
    body: "Field volunteers and residents submit incident reports with people affected and access difficulty. Duplicates are grouped without double-counting, and officers verify before moving teams.",
    image: "sec-report-fire",
    alt: "Firefighters of the Paris Fire Brigade on duty in full turnout gear",
    creditName: "Ibex73 · CC BY 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Firefighters_of_the_Paris_Fire_Brigade,_Montrouge,_July_2026_(3).jpg",
    href: "/reports",
    cta: "Report a problem",
  },
  track: {
    num: "03",
    label: "Track",
    hindi: "स्थिति देखें",
    title: "Follow your report or complaint with one ID.",
    body: "Enter a report ID (R-...) or complaint ID (CMP-...) to check live status—Received, Under review, Replied, or Closed. Private contact details are never displayed publicly.",
    image: "sec-track-quake",
    alt: "Search and rescue teams working through rubble after the 2020 Aegean Sea earthquake",
    creditName: "Oğulcan Bakiler (VOA) · Public domain",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:2020_Aegean_Sea_earthquake_search_and_rescue_efforts_2.jpg",
    href: "/track",
    cta: "Track my report",
  },
  complaint: {
    num: "04",
    label: "Complaint",
    hindi: "शिकायत दर्ज करें",
    title: "Raise delayed help or unfair response in three steps.",
    body: "File anonymously or leave a contact number, in English or Hindi. Complaints cannot be deleted by officers, closing requires a written reason, and unanswered cases escalate after 30 seconds in demo mode.",
    image: "sec-complaint-landslide",
    alt: "Major landslide blocking a mountain road in Himachal Pradesh, India",
    creditName: "Sridhar Rao · CC BY-SA 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Landslides_in_Himachal_Pradesh.jpg",
    href: "/complaints",
    cta: "File a complaint",
  },
};

export function HomePage() {
  return (
    <div className="w-full overflow-x-hidden bg-canvas text-ink">
      {/* FULL-SCREEN RESCUE HERO (3840x2550 progressive JPEG + responsive WebP sizes) */}
      <section className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-espresso text-panel">
        <ResponsivePhoto
          name="hero-rescue"
          alt="Emergency water rescue team launching a boat onto a flooded road"
          sizes="100vw"
          priority
          className="object-cover object-center"
        />
        {/* Warm sunlit espresso scrim for crisp contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ backgroundColor: "var(--color-bg-overlay)" }}
        />

        {/* Hero header */}
        <header className="relative z-10 flex w-full items-center justify-between gap-3 border-b border-white/20 px-4 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-baseline gap-2.5">
            <span className="font-display text-xl font-bold leading-none tracking-tight text-panel sm:text-2xl">
              RescueMission
            </span>
            <span className="hidden truncate text-xs text-sand sm:inline">
              Indore district · simulated demo
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/officer"
              className="hidden rounded-sm border border-white/50 px-3 py-1.5 text-sm font-semibold text-panel transition-colors hover:bg-panel hover:text-ink sm:inline-flex"
            >
              Officer view
            </Link>
            <a
              href="tel:112"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-critical-border bg-critical-solid px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-critical-solid-hover"
            >
              <PhoneCall className="h-4 w-4" />
              Call 112
            </a>
          </div>
        </header>

        {/* Hero headline + primary actions */}
        <div className="relative z-10 mx-auto w-full max-w-[1160px] px-5 py-14 sm:px-8 sm:py-20">
          <div className="max-w-[780px] space-y-6">
            <p className="inline-block border-b-2 border-accent-solid pb-1 font-display text-sm font-semibold tracking-wide text-text-inverse">
              राहत समन्वय · Multi-disaster rescue demo (Simulated)
            </p>

            <h1 className="font-display text-[2.5rem] font-extrabold leading-[1.03] tracking-tight text-panel sm:text-6xl lg:text-7xl">
              When emergency strikes, every minute counts.
            </h1>

            <p className="max-w-[560px] text-base leading-relaxed text-text-inverse sm:text-xl">
              Get help fast, report problems, track updates, or file an
              accountability complaint. Simulated exercise — no real services
              are contacted.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/help"
                className="flex min-h-[56px] items-center justify-center rounded-sm border border-accent-solid bg-accent-solid px-7 py-3 font-display text-xl font-bold text-text-on-accent transition-colors hover:bg-accent-solid-hover"
              >
                I need help
              </Link>
              <Link
                href="/reports"
                className="flex min-h-[56px] items-center justify-center rounded-sm border border-panel bg-panel px-7 py-3 font-display text-xl font-bold text-ink transition-colors hover:bg-linen"
              >
                Report a problem
              </Link>
              <Link
                href="/officer"
                className="flex min-h-[56px] items-center justify-center rounded-sm border border-white/85 bg-white/15 px-7 py-3 font-display text-xl font-bold text-panel transition-colors hover:bg-panel hover:text-ink"
              >
                Officer view
              </Link>
            </div>

            <a
              href="#services"
              className="inline-flex items-center gap-2 pt-3 text-sm text-sand hover:text-panel"
            >
              <ArrowDown className="h-4 w-4 text-text-inverse" />
              Scroll for help, report, track, and complaint
            </a>
          </div>
        </div>

        {/* Subtle wave divider */}
        <div
          className="relative z-10 w-full overflow-hidden leading-none"
          aria-hidden="true"
        >
          <div className="waterline-track-slow -mb-7 opacity-55">
            <svg
              viewBox="0 0 1440 80"
              preserveAspectRatio="none"
              className="block h-12 w-full sm:h-16"
            >
              <path
                fill="var(--color-low-solid)"
                d="M0,40 C180,10 360,70 540,40 C720,10 900,70 1080,40 C1260,10 1350,55 1440,40 L1440,80 L0,80 Z"
              />
            </svg>
          </div>
          <div className="waterline-track">
            <svg
              viewBox="0 0 1440 80"
              preserveAspectRatio="none"
              className="block h-12 w-full sm:h-16"
            >
              <path
                fill="var(--color-bg-page)"
                d="M0,44 C240,12 480,74 720,44 C960,14 1200,72 1440,44 L1440,80 L0,80 Z"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* FOUR VARIED PHOTO SECTIONS: HELP -> REPORT -> TRACK -> COMPLAINT */}
      <div id="services" className="waterline-contours">
        <div className="mx-auto max-w-[1160px] space-y-20 px-5 py-16 sm:px-8 sm:py-20">
          {/* 01 HELP (Flash flood helicopter evacuation) */}
          <section aria-labelledby="sec-help" className="space-y-6">
            <figure className="space-y-2">
              <div className="relative aspect-[16/9] max-h-[520px] w-full overflow-hidden rounded-sm border border-rule bg-linen">
                <ResponsivePhoto
                  name={PHOTO_SECTIONS.help.image}
                  alt={PHOTO_SECTIONS.help.alt}
                  sizes="(max-width: 768px) 100vw, 1160px"
                  className="object-cover"
                />
              </div>
              <figcaption className="text-xs text-muted">
                Photo:{" "}
                <a
                  href={PHOTO_SECTIONS.help.creditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-water"
                >
                  {PHOTO_SECTIONS.help.creditName} · Wikimedia Commons
                </a>
              </figcaption>
            </figure>

            <div className="grid grid-cols-1 items-end gap-6 border-t border-rule pt-6 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-8">
                <p className="flex items-baseline gap-3 font-display">
                  <span className="text-4xl font-extrabold tabular-nums text-marigold-ink">
                    {PHOTO_SECTIONS.help.num}
                  </span>
                  <span className="border-b-2 border-water pb-0.5 text-lg font-bold text-water">
                    {PHOTO_SECTIONS.help.label} · {PHOTO_SECTIONS.help.hindi}
                  </span>
                </p>
                <h2
                  id="sec-help"
                  className="font-display text-3xl font-bold leading-tight text-ink sm:text-4xl"
                >
                  {PHOTO_SECTIONS.help.title}
                </h2>
                <p className="max-w-[660px] text-base leading-relaxed text-muted">
                  {PHOTO_SECTIONS.help.body}
                </p>
              </div>
              <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
                <Link
                  href={PHOTO_SECTIONS.help.href}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-sm border border-accent-solid bg-accent-solid px-6 py-2.5 font-display text-lg font-bold text-text-on-accent transition-colors hover:bg-accent-solid-hover"
                >
                  {PHOTO_SECTIONS.help.cta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>

          {/* 02 REPORT (Fire brigade response) */}
          <section
            aria-labelledby="sec-report"
            className="grid grid-cols-1 items-center gap-8 border-t border-rule pt-16 lg:grid-cols-12 lg:gap-12"
          >
            <div className="space-y-4 lg:col-span-5">
              <p className="flex items-baseline gap-3 font-display">
                <span className="text-4xl font-extrabold tabular-nums text-marigold-ink">
                  {PHOTO_SECTIONS.report.num}
                </span>
                <span className="border-b-2 border-water pb-0.5 text-lg font-bold text-water">
                  {PHOTO_SECTIONS.report.label} · {PHOTO_SECTIONS.report.hindi}
                </span>
              </p>
              <h2
                id="sec-report"
                className="font-display text-3xl font-bold leading-tight text-ink sm:text-4xl"
              >
                {PHOTO_SECTIONS.report.title}
              </h2>
              <p className="text-base leading-relaxed text-muted">
                {PHOTO_SECTIONS.report.body}
              </p>
              <Link
                href={PHOTO_SECTIONS.report.href}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-sm border border-water bg-water px-5 py-2.5 font-display text-base font-bold text-panel transition-colors hover:bg-water-deep"
              >
                {PHOTO_SECTIONS.report.cta}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <figure className="space-y-2 lg:col-span-7">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm border border-rule bg-linen">
                <ResponsivePhoto
                  name={PHOTO_SECTIONS.report.image}
                  alt={PHOTO_SECTIONS.report.alt}
                  sizes="(max-width: 1024px) 100vw, 660px"
                  className="object-cover object-top"
                />
              </div>
              <figcaption className="text-xs text-muted">
                Photo:{" "}
                <a
                  href={PHOTO_SECTIONS.report.creditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-water"
                >
                  {PHOTO_SECTIONS.report.creditName} · Wikimedia Commons
                </a>
              </figcaption>
            </figure>
          </section>

          {/* 03 TRACK (Earthquake search & rescue) */}
          <section
            aria-labelledby="sec-track"
            className="grid grid-cols-1 items-stretch gap-8 border-t border-rule pt-16 lg:grid-cols-12 lg:gap-10"
          >
            <figure className="flex flex-col justify-between space-y-2 lg:col-span-7">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm border border-rule bg-linen">
                <ResponsivePhoto
                  name={PHOTO_SECTIONS.track.image}
                  alt={PHOTO_SECTIONS.track.alt}
                  sizes="(max-width: 1024px) 100vw, 660px"
                  className="object-cover"
                />
              </div>
              <figcaption className="text-xs text-muted">
                Photo:{" "}
                <a
                  href={PHOTO_SECTIONS.track.creditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-water"
                >
                  {PHOTO_SECTIONS.track.creditName} · Wikimedia Commons
                </a>
              </figcaption>
            </figure>

            <div className="flex flex-col justify-between space-y-5 rounded-sm border border-rule bg-panel p-6 sm:p-8 lg:col-span-5">
              <div className="space-y-3">
                <p className="flex items-baseline gap-3 font-display">
                  <span className="text-4xl font-extrabold tabular-nums text-marigold-ink">
                    {PHOTO_SECTIONS.track.num}
                  </span>
                  <span className="border-b-2 border-water pb-0.5 text-lg font-bold text-water">
                    {PHOTO_SECTIONS.track.label} · {PHOTO_SECTIONS.track.hindi}
                  </span>
                </p>
                <h2
                  id="sec-track"
                  className="font-display text-3xl font-bold leading-tight text-ink"
                >
                  {PHOTO_SECTIONS.track.title}
                </h2>
                <p className="text-base leading-relaxed text-muted">
                  {PHOTO_SECTIONS.track.body}
                </p>
              </div>

              <div className="space-y-3 border-t border-rule pt-4">
                <div className="flex flex-wrap gap-2 text-xs font-semibold text-ink">
                  <span className="rounded-sm border border-rule bg-canvas px-2.5 py-1">
                    Received
                  </span>
                  <span className="rounded-sm border border-high-border bg-high-solid px-2.5 py-1 text-high-text">
                    Under review
                  </span>
                  <span className="rounded-sm border border-resolved-border bg-resolved-solid px-2.5 py-1 text-white">
                    Replied
                  </span>
                  <span className="rounded-sm border border-rule bg-canvas px-2.5 py-1 text-muted">
                    Closed
                  </span>
                </div>
                <Link
                  href={PHOTO_SECTIONS.track.href}
                  className="inline-flex min-h-[46px] items-center gap-2 font-display text-lg font-bold text-water hover:underline"
                >
                  {PHOTO_SECTIONS.track.cta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>

          {/* 04 COMPLAINT (Landslide blocking road) */}
          <section
            aria-labelledby="sec-complaint"
            className="grid grid-cols-1 items-center gap-8 border-t border-rule pt-16 lg:grid-cols-12 lg:gap-12"
          >
            <div className="space-y-4 border-l-[3px] border-accent-solid pl-5 lg:col-span-6">
              <p className="flex items-baseline gap-3 font-display">
                <span className="text-4xl font-extrabold tabular-nums text-marigold-ink">
                  {PHOTO_SECTIONS.complaint.num}
                </span>
                <span className="border-b-2 border-water pb-0.5 text-lg font-bold text-water">
                  {PHOTO_SECTIONS.complaint.label} ·{" "}
                  {PHOTO_SECTIONS.complaint.hindi}
                </span>
              </p>
              <h2
                id="sec-complaint"
                className="font-display text-3xl font-bold leading-tight text-ink sm:text-4xl"
              >
                {PHOTO_SECTIONS.complaint.title}
              </h2>
              <p className="text-base leading-relaxed text-muted">
                {PHOTO_SECTIONS.complaint.body}
              </p>
              <Link
                href={PHOTO_SECTIONS.complaint.href}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-sm border border-water bg-panel px-5 py-2.5 font-display text-base font-bold text-water transition-colors hover:bg-water hover:text-panel"
              >
                {PHOTO_SECTIONS.complaint.cta}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <figure className="space-y-2 lg:col-span-6">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm border border-rule bg-linen">
                <ResponsivePhoto
                  name={PHOTO_SECTIONS.complaint.image}
                  alt={PHOTO_SECTIONS.complaint.alt}
                  sizes="(max-width: 1024px) 100vw, 560px"
                  className="object-cover"
                />
              </div>
              <figcaption className="text-xs text-muted">
                Photo:{" "}
                <a
                  href={PHOTO_SECTIONS.complaint.creditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-water"
                >
                  {PHOTO_SECTIONS.complaint.creditName} · Wikimedia Commons
                </a>
              </figcaption>
            </figure>
          </section>
        </div>
      </div>

      {/* CLOSING WARM LINEN BAND */}
      <footer className="border-t border-rule bg-linen text-ink">
        <div className="mx-auto max-w-[1160px] space-y-6 px-5 py-12 sm:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="space-y-2">
              <h2 className="font-display text-3xl font-bold leading-tight text-ink">
                Indore District Rescue Demo
              </h2>
              <p className="text-sm text-muted">
                Simulated exercise only. Officers confirm every dispatch, alerts
                are simulated, and silent areas are never called safe.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/help"
                className="rounded-sm border border-accent-solid bg-accent-solid px-5 py-3 font-display text-lg font-bold text-text-on-accent hover:bg-accent-solid-hover"
              >
                I need help
              </Link>
              <Link
                href="/officer"
                className="rounded-sm border border-water bg-panel px-5 py-3 font-display text-lg font-bold text-water hover:bg-water hover:text-panel"
              >
                Officer view
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-5 text-xs text-muted">
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Link href="/reports" className="hover:text-ink hover:underline">
                Report a problem
              </Link>
              <Link href="/track" className="hover:text-ink hover:underline">
                Track my report
              </Link>
              <Link href="/complaints" className="hover:text-ink hover:underline">
                File a complaint
              </Link>
              <Link href="/officer" className="hover:text-ink hover:underline">
                Officer view
              </Link>
              <a href="tel:112" className="font-semibold text-critical underline">
                Call 112
              </a>
            </div>
            <span>
              Hero photo:{" "}
              <a
                href={HERO_CREDIT.url}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-ink"
              >
                {HERO_CREDIT.author} · Wikimedia Commons
              </a>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
