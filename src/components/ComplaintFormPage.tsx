"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, PhoneCall, Upload, X } from "lucide-react";
import { useRescueStore } from "@/lib/store";
import { shortZoneLabel } from "@/lib/ui";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_DEPARTMENTS,
  getCategoryLabel,
  type ComplaintLang,
} from "@/lib/complaint-i18n";
import type { ComplaintCategory } from "@/types/rescue";

const COPY = {
  en: {
    emergencyTitle: "Life-threatening situation? Call 112",
    emergencySub: "Do not wait for a complaint reply in an emergency.",
    call112: "Call 112",
    demoBanner:
      "Demo only: complaints submitted here stay in your browser and do not reach any real authority.",
    heading: "File a complaint",
    subheading: "Three quick steps. Works on a phone. Anonymous filing is allowed.",
    trackLink: "Track complaint",
    officerLink: "Officer view",
    step1Title: "1. What happened?",
    step2Title: "2. Where and which department?",
    step3Title: "3. Your details (optional)",
    lifeThreatLabel: "This involves a life-threatening situation",
    zoneLabel: "Zone",
    locationLabel: "Exact area or landmark",
    locationPlaceholder: "Street, colony, school, or shelter name",
    deptLabel: "Department",
    descLabel: "Short description",
    descPlaceholder: "Briefly describe what happened and when",
    photoLabel: "Optional photo",
    photoHelp: "Attach a small photo from your phone (stored locally in this demo).",
    removePhoto: "Remove photo",
    nameLabel: "Name (optional)",
    namePlaceholder: "Leave blank to stay anonymous",
    phoneLabel: "Phone (optional)",
    phonePlaceholder: "Leave blank to stay anonymous",
    privacyNote:
      "Your name and phone are never shown on the public Track complaint page.",
    back: "Back",
    next: "Next step",
    submit: "Submit complaint",
    submittedTitle: "Complaint received",
    submittedSub: "Keep your complaint ID to check status at any time.",
    idLabel: "Complaint ID",
    trackNow: "Track this complaint",
    fileAnother: "File another complaint",
    errStep1: "Select what happened to continue.",
    errStep2: "Enter location and a short description.",
  },
  hi: {
    emergencyTitle: "जान को खतरा है? 112 पर कॉल करें",
    emergencySub: "आपात स्थिति में शिकायत के जवाब का इंतजार न करें।",
    call112: "112 पर कॉल करें",
    demoBanner:
      "केवल डेमो: यहाँ दर्ज शिकायतें केवल आपके ब्राउज़र में रहती हैं और किसी वास्तविक प्राधिकरण तक नहीं पहुँचतीं।",
    heading: "शिकायत दर्ज करें",
    subheading: "केवल तीन सरल चरण। मोबाइल पर आसान। गुमनाम शिकायत की अनुमति है।",
    trackLink: "शिकायत ट्रैक करें",
    officerLink: "अधिकारी दृश्य",
    step1Title: "1. क्या हुआ?",
    step2Title: "2. कहाँ और किस विभाग के खिलाफ?",
    step3Title: "3. आपका विवरण (वैकल्पिक)",
    lifeThreatLabel: "इसमें जान को खतरा शामिल है",
    zoneLabel: "क्षेत्र (ज़ोन)",
    locationLabel: "सटीक स्थान या पहचान",
    locationPlaceholder: "गली, कॉलोनी, स्कूल या शिविर का नाम",
    deptLabel: "विभाग",
    descLabel: "संक्षिप्त विवरण",
    descPlaceholder: "संक्षेप में लिखें कि क्या और कब हुआ",
    photoLabel: "वैकल्पिक फोटो",
    photoHelp: "मोबाइल से छोटी फोटो जोड़ें (केवल लोकल डेमो में सुरक्षित)।",
    removePhoto: "फोटो हटाएं",
    nameLabel: "नाम (वैकल्पिक)",
    namePlaceholder: "गुमनाम रहने के लिए खाली छोड़ दें",
    phoneLabel: "फोन (वैकल्पिक)",
    phonePlaceholder: "गुमनाम रहने के लिए खाली छोड़ दें",
    privacyNote:
      "आपका नाम और फोन सार्वजनिक ट्रैक शिकायत पेज पर कभी नहीं दिखाया जाएगा।",
    back: "पीछे",
    next: "अगला चरण",
    submit: "शिकायत जमा करें",
    submittedTitle: "शिकायत प्राप्त हुई",
    submittedSub: "स्थिति देखने के लिए अपनी शिकायत संख्या सुरक्षित रखें।",
    idLabel: "शिकायत संख्या",
    trackNow: "यह शिकायत ट्रैक करें",
    fileAnother: "एक और शिकायत दर्ज करें",
    errStep1: "आगे बढ़ने के लिए चुनें कि क्या हुआ।",
    errStep2: "स्थान और संक्षिप्त विवरण लिखें।",
  },
} as const;

export function ComplaintFormPage() {
  const { state, actions } = useRescueStore();
  const [lang, setLang] = useState<ComplaintLang>("en");
  const t = COPY[lang];

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [category, setCategory] = useState<ComplaintCategory | null>(null);
  const [lifeThreatening, setLifeThreatening] = useState(false);

  const [zoneId, setZoneId] = useState(state.zones[0]?.id ?? "Z-01");
  const [locationText, setLocationText] = useState("");
  const [department, setDepartment] = useState(COMPLAINT_DEPARTMENTS[0].value);
  const [description, setDescription] = useState("");
  const [photoName, setPhotoName] = useState<string | undefined>(undefined);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);

  const [complainantName, setComplainantName] = useState("");
  const [complainantPhone, setComplainantPhone] = useState("");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoName(file.name);
    if (file.size <= 350_000) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setPhotoDataUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      // Avoid blowing localStorage quota on large phone photos
      setPhotoDataUrl(undefined);
    }
  };

  const goNext = () => {
    setErrorMsg(null);
    if (step === 1) {
      if (!category) {
        setErrorMsg(t.errStep1);
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!locationText.trim() || !description.trim()) {
        setErrorMsg(t.errStep2);
        return;
      }
      setStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!category || !locationText.trim() || !description.trim()) {
      setErrorMsg(t.errStep2);
      return;
    }
    setSubmitting(true);
    let customId: string | undefined;
    let notice = "Saved on this device only";

    try {
      const res = await fetch("/api/public/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          zoneId,
          locationText,
          department,
          description,
          lifeThreatening,
          complainantName,
          complainantPhone,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.id) customId = String(data.id);
        notice =
          data?.savedTo === "supabase"
            ? "Saved to shared database. This tracking ID works from any device."
            : "Saved on this device only";
      }
    } catch {
      notice = "Saved on this device only";
    }

    const id = actions.submitComplaint(
      {
        category,
        zoneId,
        locationText,
        department,
        description,
        lifeThreatening,
        photoName,
        photoDataUrl,
        complainantName,
        complainantPhone,
      },
      customId
    );
    setSaveNotice(notice);
    setSubmittedId(id);
    setSubmitting(false);
  };

  const resetForm = () => {
    setStep(1);
    setCategory(null);
    setLifeThreatening(false);
    setLocationText("");
    setDepartment(COMPLAINT_DEPARTMENTS[0].value);
    setDescription("");
    setPhotoName(undefined);
    setPhotoDataUrl(undefined);
    setComplainantName("");
    setComplainantPhone("");
    setErrorMsg(null);
    setSubmittedId(null);
  };

  return (
    <div className="mx-auto max-w-[680px] space-y-4 px-3.5 py-4 sm:px-5">
      {/* Persistent Call 112 Safety Bar */}
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-critical bg-critical-subtle px-3.5 py-2.5 text-ink"
      >
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-tight text-critical">
            {t.emergencyTitle}
          </p>
          <p className="text-xs text-ink">{t.emergencySub}</p>
        </div>
        <a
          href="tel:112"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-critical bg-critical px-3 py-2 text-xs font-semibold text-panel hover:bg-critical-solid-hover"
        >
          <PhoneCall className="h-3.5 w-3.5" />
          {t.call112}
        </a>
      </div>

      {/* Demo Disclaimer */}
      <div className="border-l-[3px] border-warning bg-high-subtle px-3 py-2 text-xs text-ink">
        {t.demoBanner}
      </div>

      {/* Heading + Language Switch + Secondary Links */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">{t.heading}</h1>
          <p className="text-xs text-muted">{t.subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex overflow-hidden rounded-sm border border-rule bg-panel">
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2.5 py-1.5 text-xs font-medium ${
                lang === "en" ? "bg-ink text-panel" : "text-ink hover:bg-canvas"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang("hi")}
              className={`px-2.5 py-1.5 text-xs font-medium ${
                lang === "hi" ? "bg-ink text-panel" : "text-ink hover:bg-canvas"
              }`}
            >
              हिंदी
            </button>
          </div>
          <Link
            href="/track"
            className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-water hover:bg-water-wash"
          >
            {t.trackLink}
          </Link>
          <Link
            href="/complaints/officer"
            className="rounded-sm border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
          >
            {t.officerLink}
          </Link>
        </div>
      </div>

      {/* Submitted Confirmation Card */}
      {submittedId ? (
        <section className="space-y-4 rounded-sm border border-rule bg-panel p-5">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-water text-panel">
              <Check className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-bold text-ink">
                {t.submittedTitle}
              </h2>
              <p className="text-xs text-muted">{t.submittedSub}</p>
            </div>
          </div>

          <div className="border border-rule bg-canvas px-4 py-3">
            <p className="text-xs text-muted">{t.idLabel}</p>
            <p className="font-display text-3xl font-bold tabular-nums text-ink">
              {submittedId}
            </p>
            {category && (
              <p className="mt-1 text-xs text-muted">
                {getCategoryLabel(category, lang)} · {department}
              </p>
            )}
          </div>
          {saveNotice && (
            <p className="border-l-[3px] border-marigold bg-high-subtle px-3 py-2 text-xs font-medium text-ink">
              {saveNotice}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/track?id=${encodeURIComponent(submittedId)}`}
              className="rounded-sm border border-ink bg-ink px-4 py-2.5 text-xs font-semibold text-panel hover:bg-accent-solid-hover"
            >
              {t.trackNow}
            </Link>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-sm border border-rule bg-panel px-4 py-2.5 text-xs font-medium text-ink hover:bg-canvas"
            >
              {t.fileAnother}
            </button>
          </div>
        </section>
      ) : (
        /* Three-Step Form */
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-sm border border-rule bg-panel p-4 sm:p-5"
        >
          {/* Step indicator */}
          <div className="grid grid-cols-3 divide-x divide-rule border border-rule text-xs">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  if (n < step) setStep(n as 1 | 2 | 3);
                }}
                className={`py-2 font-medium tabular-nums ${
                  step === n
                    ? "bg-water-wash font-semibold text-water"
                    : step > n
                    ? "bg-canvas text-ink"
                    : "bg-panel text-muted"
                }`}
              >
                {lang === "hi" ? `चरण ${n} / 3` : `Step ${n} of 3`}
              </button>
            ))}
          </div>

          {/* Step 1: What happened */}
          {step === 1 && (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold text-ink">{t.step1Title}</h2>
              <div className="divide-y divide-rule border border-rule">
                {COMPLAINT_CATEGORIES.map((item) => {
                  const selected = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCategory(item.id)}
                      className={`flex w-full items-center justify-between px-3.5 py-3.5 text-left text-sm font-medium transition-colors ${
                        selected
                          ? "bg-water-wash text-ink"
                          : "bg-panel text-ink hover:bg-canvas"
                      }`}
                    >
                      <span>{item[lang]}</span>
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-sm border ${
                          selected
                            ? "border-water bg-water text-panel"
                            : "border-rule bg-panel"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-sm border border-rule bg-canvas px-3 py-2.5 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={lifeThreatening}
                  onChange={(e) => setLifeThreatening(e.target.checked)}
                  className="h-4 w-4 accent-critical"
                />
                {t.lifeThreatLabel}
              </label>

              {lifeThreatening && (
                <div className="border-l-[3px] border-critical bg-critical-subtle px-3 py-2 text-xs text-critical">
                  <strong>{t.emergencyTitle}.</strong>{" "}
                  <a href="tel:112" className="underline">
                    {t.call112}
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Where and department */}
          {step === 2 && (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold text-ink">{t.step2Title}</h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink">
                    {t.zoneLabel}
                  </label>
                  <select
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-rule bg-panel px-3 py-2.5 text-sm text-ink"
                  >
                    {state.zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {shortZoneLabel(z.id)} — {z.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink">
                    {t.deptLabel}
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-rule bg-panel px-3 py-2.5 text-sm text-ink"
                  >
                    {COMPLAINT_DEPARTMENTS.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d[lang]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink">
                  {t.locationLabel}
                </label>
                <input
                  required
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder={t.locationPlaceholder}
                  className="mt-1 w-full rounded-sm border border-rule bg-panel px-3 py-2.5 text-sm text-ink placeholder:text-muted"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink">
                  {t.descLabel}
                </label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.descPlaceholder}
                  className="mt-1 w-full rounded-sm border border-rule bg-panel px-3 py-2.5 text-sm text-ink placeholder:text-muted"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink">
                  {t.photoLabel}
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-sm border border-dashed border-rule bg-canvas px-3 py-2.5 text-xs text-ink hover:bg-low-solid">
                  <Upload className="h-4 w-4 text-water" />
                  <span>{photoName || t.photoHelp}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>
                {photoName && (
                  <div className="flex items-center justify-between gap-2 text-xs text-muted">
                    <span>{photoName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoName(undefined);
                        setPhotoDataUrl(undefined);
                      }}
                      className="inline-flex items-center gap-1 text-critical hover:underline"
                    >
                      <X className="h-3.5 w-3.5" />
                      {t.removePhoto}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Name & phone (optional) */}
          {step === 3 && (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold text-ink">{t.step3Title}</h2>
              <p className="border-l-2 border-water bg-water-wash px-3 py-2 text-xs text-ink">
                {t.privacyNote}
              </p>

              <div>
                <label className="block text-xs font-medium text-ink">
                  {t.nameLabel}
                </label>
                <input
                  value={complainantName}
                  onChange={(e) => setComplainantName(e.target.value)}
                  placeholder={t.namePlaceholder}
                  className="mt-1 w-full rounded-sm border border-rule bg-panel px-3 py-2.5 text-sm text-ink placeholder:text-muted"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink">
                  {t.phoneLabel}
                </label>
                <input
                  type="tel"
                  value={complainantPhone}
                  onChange={(e) => setComplainantPhone(e.target.value)}
                  placeholder={t.phonePlaceholder}
                  className="mt-1 w-full rounded-sm border border-rule bg-panel px-3 py-2.5 text-sm text-ink placeholder:text-muted"
                />
              </div>

              <div className="rounded-sm border border-rule bg-canvas px-3 py-2.5 text-xs text-ink">
                <p>
                  <strong>{category ? getCategoryLabel(category, lang) : ""}</strong> ·{" "}
                  {department}
                </p>
                <p className="mt-0.5 text-muted">
                  {shortZoneLabel(zoneId)} — {locationText}
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <p className="border-l-2 border-critical bg-critical-subtle px-3 py-2 text-xs text-critical">
              {errorMsg}
            </p>
          )}

          {/* Navigation buttons */}
          <div className="flex items-center justify-between gap-2 border-t border-rule pt-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep((step - 1) as 1 | 2);
                }}
                className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-panel px-3.5 py-2.5 text-xs font-medium text-ink hover:bg-canvas"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t.back}
              </button>
            ) : (
              <span />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1.5 rounded-sm border border-water bg-water px-4 py-2.5 text-xs font-semibold text-panel hover:bg-accent-solid-hover"
              >
                {t.next}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                className="rounded-sm border border-ink bg-ink px-5 py-2.5 text-xs font-semibold text-panel hover:bg-accent-solid-hover"
              >
                {t.submit}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
