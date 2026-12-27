"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";

function sanitizeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/officer";
  return raw;
}

function OfficerLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNext(searchParams.get("next"));

  const [passcode, setPasscode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Could not sign in.");
        setSubmitting(false);
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-[420px] flex-col justify-center px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-sm border border-rule bg-panel p-6"
      >
        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-water">
            <Lock className="h-3.5 w-3.5" />
            Protected officer room
          </p>
          <h1 className="font-display text-3xl font-bold text-ink">
            Officer login
          </h1>
          <p className="text-sm text-muted">
            Enter the server passcode (<code className="text-xs">OFFICER_PASSCODE</code>)
            to view officer pages and actions.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="officer-passcode" className="block text-sm font-medium text-ink">
            Passcode
          </label>
          <input
            id="officer-passcode"
            type="password"
            autoComplete="current-password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter officer passcode"
            className="w-full rounded-sm border border-rule bg-panel px-3 py-3 text-base text-ink placeholder:text-muted"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="border-l-[3px] border-critical bg-[#FDECEC] px-3 py-2 text-xs font-medium text-critical"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-sm border border-water bg-water px-4 py-3 font-display text-base font-bold text-panel transition-colors hover:bg-water-deep disabled:opacity-60"
        >
          {submitting ? "Checking..." : "Sign in"}
        </button>

        <div className="flex items-center justify-between border-t border-rule pt-3 text-xs text-muted">
          <Link href="/" className="text-water hover:underline">
            Back to home
          </Link>
          <span>HttpOnly signed session</span>
        </div>
      </form>
    </div>
  );
}

export default function OfficerLoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted">Loading login...</div>}>
      <OfficerLoginForm />
    </Suspense>
  );
}
